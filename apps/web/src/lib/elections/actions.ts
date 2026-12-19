/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  and,
  buildFallbackSlug,
  election,
  electionCandidate,
  electionVote,
  eq,
  inArray,
  isElectionVotingOpen,
  isEligibleVoter,
  isValidSlug,
  member,
  slugifyAscii,
  validateBallotSelection,
} from "@qingjian/core";

import type { ActionState } from "@/lib/admin/action-state";
import { writeAudit } from "@/lib/audit";
import { parseDateTimeLocal } from "@/lib/datetime";
import { getDb } from "@/lib/db";
import { requireAdmin, requireUser } from "@/lib/session";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function nullable(value: string | undefined): string | null {
  return value && value.length > 0 ? value : null;
}

function todayShanghai(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
}

const electionSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, "请填写选举名称").max(200, "标题过长"),
  slug: z.string().trim().optional(),
  description: z.string().trim().max(20000, "说明过长").optional(),
  opensAt: z.string().optional(),
  closesAt: z.string().optional(),
  maxChoices: z.coerce.number().int().min(1, "每人可投票数至少为 1").max(50, "每人可投票数过多"),
  status: z.enum(["draft", "voting", "closed"]),
  resultsPublished: z.boolean(),
});

export async function saveElection(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireAdmin("members.review");
  const parsed = electionSchema.safeParse({
    id: field(formData, "id") || undefined,
    title: field(formData, "title"),
    slug: field(formData, "slug"),
    description: field(formData, "description"),
    opensAt: field(formData, "opensAt"),
    closesAt: field(formData, "closesAt"),
    maxChoices: field(formData, "maxChoices") || "1",
    status: field(formData, "status") || "draft",
    resultsPublished: formData.get("resultsPublished") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "输入有误" };
  const data = parsed.data;

  const opensAt = parseDateTimeLocal(data.opensAt ?? "");
  const closesAt = parseDateTimeLocal(data.closesAt ?? "");
  if ((data.opensAt ?? "").trim() && !opensAt) return { error: "开始时间格式不正确" };
  if ((data.closesAt ?? "").trim() && !closesAt) return { error: "截止时间格式不正确" };
  if (opensAt && closesAt && closesAt <= opensAt) return { error: "截止时间应晚于开始时间" };

  let slug: string;
  if ((data.slug ?? "").trim().length > 0) {
    slug = slugifyAscii(data.slug ?? "");
    if (!isValidSlug(slug)) return { error: "Slug 仅支持英文字母、数字与连字符" };
  } else {
    slug = buildFallbackSlug("election", randomUUID());
  }

  const db = getDb();
  try {
    const existingRows = data.id
      ? await db.select().from(election).where(eq(election.id, data.id))
      : [];
    const existing = existingRows[0];
    if (data.id && !existing) return { error: "选举不存在或已被删除" };

    const slugRows = await db.select({ id: election.id }).from(election).where(eq(election.slug, slug));
    if (slugRows[0] && slugRows[0].id !== data.id) return { error: "该 Slug 已被其他选举使用" };

    const id = data.id ?? randomUUID();
    const values = {
      title: data.title,
      slug,
      description: data.description ?? "",
      opensAt,
      closesAt,
      maxChoices: data.maxChoices,
      status: data.status,
      resultsPublished: data.resultsPublished,
      updatedAt: new Date(),
    };
    if (data.id) {
      await db.update(election).set(values).where(eq(election.id, data.id));
    } else {
      await db.insert(election).values({ id, ...values, createdBy: session.user.id });
    }
    await writeAudit({
      actorId: session.user.id,
      action: data.id ? "election.update" : "election.create",
      targetType: "election",
      targetId: id,
      diff: { title: data.title, slug, status: data.status, maxChoices: data.maxChoices },
    });
  } catch {
    return { error: "保存失败，请稍后重试" };
  }

  revalidatePath("/elections");
  revalidatePath(`/elections/${slug}`);
  revalidatePath("/admin/elections");
  redirect("/admin/elections");
}

export async function deleteElectionAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("members.review");
  const id = field(formData, "id");
  if (!id) redirect("/admin/elections");
  const db = getDb();
  const rows = await db.select().from(election).where(eq(election.id, id));
  const existing = rows[0];
  if (existing) {
    await db.delete(election).where(eq(election.id, id));
    await writeAudit({
      actorId: session.user.id,
      action: "election.delete",
      targetType: "election",
      targetId: id,
      diff: { title: existing.title, slug: existing.slug },
    });
  }
  revalidatePath("/elections");
  revalidatePath("/admin/elections");
  redirect("/admin/elections");
}

const candidateSchema = z.object({
  name: z.string().trim().min(1, "请填写候选人姓名").max(100, "姓名过长"),
  position: z.string().trim().max(100, "职位过长").optional(),
  bio: z.string().trim().max(1000, "简介过长").optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999),
});

export async function addCandidateAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("members.review");
  const electionId = field(formData, "electionId").trim();
  if (!electionId) redirect("/admin/elections");
  const parsed = candidateSchema.safeParse({
    name: field(formData, "name"),
    position: field(formData, "position"),
    bio: field(formData, "bio"),
    sortOrder: field(formData, "sortOrder") || "0",
  });
  if (!parsed.success) redirect(`/admin/elections/${electionId}?error=candidate_invalid`);
  const data = parsed.data;

  const db = getDb();
  const id = randomUUID();
  await db.insert(electionCandidate).values({
    id,
    electionId,
    name: data.name,
    position: nullable(data.position),
    bio: nullable(data.bio),
    sortOrder: data.sortOrder,
  });
  await writeAudit({
    actorId: session.user.id,
    action: "election.candidate_add",
    targetType: "election_candidate",
    targetId: id,
    diff: { electionId, name: data.name },
  });
  revalidatePath(`/admin/elections/${electionId}`);
  redirect(`/admin/elections/${electionId}?ok=candidate_added`);
}

export async function deleteCandidateAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("members.review");
  const candidateId = field(formData, "candidateId").trim();
  const electionId = field(formData, "electionId").trim();
  if (!candidateId || !electionId) redirect("/admin/elections");
  const db = getDb();
  const rows = await db
    .select()
    .from(electionCandidate)
    .where(and(eq(electionCandidate.id, candidateId), eq(electionCandidate.electionId, electionId)));
  const existing = rows[0];
  if (existing) {
    await db.delete(electionCandidate).where(eq(electionCandidate.id, candidateId));
    await writeAudit({
      actorId: session.user.id,
      action: "election.candidate_delete",
      targetType: "election_candidate",
      targetId: candidateId,
      diff: { electionId, name: existing.name },
    });
  }
  revalidatePath(`/admin/elections/${electionId}`);
  redirect(`/admin/elections/${electionId}`);
}

// --- Member ballot -----------------------------------------------------------------

export async function castVoteAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const electionId = field(formData, "electionId").trim();
  if (!electionId) return { error: "选举参数无效" };

  const db = getDb();
  const electionRows = await db.select().from(election).where(eq(election.id, electionId));
  const round = electionRows[0];
  if (!round) return { error: "选举不存在" };
  if (!isElectionVotingOpen(round)) return { error: "当前不在投票时间内" };

  const memberRows = await db
    .select({ status: member.status, validUntil: member.validUntil })
    .from(member)
    .where(eq(member.userId, user.id));
  if (!isEligibleVoter(memberRows[0], todayShanghai())) {
    return { error: "只有有效会员可以参与投票，请先完成入会或续费。" };
  }

  const candidateIds = formData
    .getAll("candidate")
    .filter((value): value is string => typeof value === "string" && value.length > 0);
  const selectionError = validateBallotSelection(candidateIds, round.maxChoices);
  if (selectionError) return { error: selectionError };

  const uniqueIds = [...new Set(candidateIds)];
  const validCandidates = await db
    .select({ id: electionCandidate.id })
    .from(electionCandidate)
    .where(
      and(eq(electionCandidate.electionId, round.id), inArray(electionCandidate.id, uniqueIds)),
    );
  if (validCandidates.length !== uniqueIds.length) {
    return { error: "所选候选人无效，请刷新页面后重试。" };
  }

  const now = new Date();
  try {
    await db.transaction(async (tx) => {
      await tx
        .delete(electionVote)
        .where(and(eq(electionVote.electionId, round.id), eq(electionVote.userId, user.id)));
      await tx.insert(electionVote).values(
        uniqueIds.map((candidateId) => ({
          id: randomUUID(),
          electionId: round.id,
          userId: user.id,
          candidateId,
          createdAt: now,
        })),
      );
    });
  } catch {
    return { error: "提交选票失败，请稍后重试。" };
  }

  await writeAudit({
    actorId: user.id,
    action: "election.vote",
    targetType: "election",
    targetId: round.id,
    diff: { slug: round.slug, choices: uniqueIds.length },
  });

  revalidatePath(`/elections/${round.slug}`);
  redirect(`/elections/${round.slug}?voted=1`);
}
