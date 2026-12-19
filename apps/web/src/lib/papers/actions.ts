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
  callForPapers,
  eq,
  isValidSlug,
  paperReview,
  paperSubmission,
  slugifyAscii,
  user,
} from "@qingjian/core";

import type { ActionState } from "@/lib/admin/action-state";
import { writeAudit } from "@/lib/audit";
import { parseDateTimeLocal } from "@/lib/datetime";
import { getDb } from "@/lib/db";
import { storeAttachmentUpload } from "@/lib/media-store";
import { notifyUser } from "@/lib/notify";
import { emitWebhook } from "@/lib/webhooks";
import { requireAdmin, requireUser } from "@/lib/session";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function nullable(value: string | undefined): string | null {
  return value && value.length > 0 ? value : null;
}

const callSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, "请填写征文标题").max(200, "标题过长"),
  slug: z.string().trim().optional(),
  summary: z.string().trim().max(500, "摘要过长").optional(),
  content: z.string().trim().max(20000, "正文过长").optional(),
  opensAt: z.string().optional(),
  closesAt: z.string().optional(),
  status: z.enum(["draft", "open", "closed"]),
});

export async function saveCallForPapers(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireAdmin("content.manage");
  const parsed = callSchema.safeParse({
    id: field(formData, "id") || undefined,
    title: field(formData, "title"),
    slug: field(formData, "slug"),
    summary: field(formData, "summary"),
    content: field(formData, "content"),
    opensAt: field(formData, "opensAt"),
    closesAt: field(formData, "closesAt"),
    status: field(formData, "status") || "draft",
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
    if (!isValidSlug(slug)) {
      return { error: "Slug 仅支持英文字母、数字与连字符，例如 annual-call-2026" };
    }
  } else {
    slug = buildFallbackSlug("call", randomUUID());
  }

  const db = getDb();
  try {
    const existingRows = data.id
      ? await db.select().from(callForPapers).where(eq(callForPapers.id, data.id))
      : [];
    const existing = existingRows[0];
    if (data.id && !existing) return { error: "征文不存在或已被删除" };

    const slugRows = await db
      .select({ id: callForPapers.id })
      .from(callForPapers)
      .where(eq(callForPapers.slug, slug));
    if (slugRows[0] && slugRows[0].id !== data.id) {
      return { error: "该 Slug 已被其他征文使用" };
    }

    const id = data.id ?? randomUUID();
    const values = {
      title: data.title,
      slug,
      summary: nullable(data.summary),
      content: data.content ?? "",
      opensAt,
      closesAt,
      status: data.status,
      updatedAt: new Date(),
    };
    if (data.id) {
      await db.update(callForPapers).set(values).where(eq(callForPapers.id, data.id));
    } else {
      await db.insert(callForPapers).values({ id, ...values, createdBy: session.user.id });
    }

    await writeAudit({
      actorId: session.user.id,
      action: data.id ? "paper.call_update" : "paper.call_create",
      targetType: "call_for_papers",
      targetId: id,
      diff: { title: data.title, slug, status: data.status },
    });
  } catch {
    return { error: "保存失败，请稍后重试" };
  }

  revalidatePath("/papers");
  revalidatePath(`/papers/${slug}`);
  revalidatePath("/admin/papers");
  redirect("/admin/papers");
}

export async function deleteCallAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("content.manage");
  const id = field(formData, "id");
  if (!id) redirect("/admin/papers");
  const db = getDb();
  const rows = await db.select().from(callForPapers).where(eq(callForPapers.id, id));
  const existing = rows[0];
  if (existing) {
    await db.delete(callForPapers).where(eq(callForPapers.id, id));
    await writeAudit({
      actorId: session.user.id,
      action: "paper.call_delete",
      targetType: "call_for_papers",
      targetId: id,
      diff: { title: existing.title, slug: existing.slug },
    });
  }
  revalidatePath("/papers");
  revalidatePath("/admin/papers");
  redirect("/admin/papers");
}

// --- Member submission -------------------------------------------------------------

const submissionSchema = z.object({
  callId: z.string().min(1, "征文参数无效"),
  title: z.string().trim().min(1, "请填写文章标题").max(200, "标题过长"),
  content: z.string().trim().min(1, "请填写文章正文").max(30000, "正文过长"),
});

export async function submitPaperAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const sessionUser = await requireUser();
  const parsed = submissionSchema.safeParse({
    callId: field(formData, "callId"),
    title: field(formData, "title"),
    content: field(formData, "content"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "输入有误" };
  const data = parsed.data;

  const db = getDb();
  const callSlugRef = { slug: "" };
  try {
    const callRows = await db.select().from(callForPapers).where(eq(callForPapers.id, data.callId));
    const call = callRows[0];
    if (!call) return { error: "征文不存在" };
    const now = new Date();
    const open =
      call.status === "open" &&
      (!call.opensAt || now >= call.opensAt) &&
      (!call.closesAt || now <= call.closesAt);
    if (!open) return { error: "当前不在征稿时间内" };
    callSlugRef.slug = call.slug;

    const existingRows = await db
      .select()
      .from(paperSubmission)
      .where(
        and(eq(paperSubmission.callId, call.id), eq(paperSubmission.userId, sessionUser.id)),
      );
    const existing = existingRows[0];
    if (existing && existing.status !== "revision") {
      return { error: "您已提交过该征文的稿件，请勿重复提交。" };
    }

    const attachmentFile = formData.get("attachment");
    let attachmentMediaId: string | null = null;
    if (attachmentFile instanceof File && attachmentFile.size > 0) {
      const stored = await storeAttachmentUpload(attachmentFile, sessionUser.id);
      if (!stored.ok) return { error: stored.error };
      attachmentMediaId = stored.media.id;
    }

    if (existing) {
      await db
        .update(paperSubmission)
        .set({
          title: data.title,
          content: data.content,
          ...(attachmentMediaId ? { attachmentMediaId } : {}),
          status: "submitted",
          updatedAt: now,
        })
        .where(eq(paperSubmission.id, existing.id));
      await writeAudit({
        actorId: sessionUser.id,
        action: "paper.submit",
        targetType: "paper_submission",
        targetId: existing.id,
        diff: { callId: call.id, title: data.title, resubmission: true },
      });
    } else {
      const submissionId = randomUUID();
      await db.insert(paperSubmission).values({
        id: submissionId,
        callId: call.id,
        userId: sessionUser.id,
        title: data.title,
        content: data.content,
        attachmentMediaId,
        status: "submitted",
      });
      await writeAudit({
        actorId: sessionUser.id,
        action: "paper.submit",
        targetType: "paper_submission",
        targetId: submissionId,
        diff: { callId: call.id, title: data.title, resubmission: false },
      });
    }
  } catch {
    return { error: "提交失败，请稍后重试" };
  }

  revalidatePath(`/papers`);
  revalidatePath(`/papers/${callSlugRef.slug}`);
  redirect(`/papers/${callSlugRef.slug}?submitted=1`);
}

// --- Admin review ------------------------------------------------------------------

const recommendationStatus: Record<string, "accepted" | "revision" | "rejected"> = {
  accept: "accepted",
  revise: "revision",
  reject: "rejected",
};

export async function reviewSubmissionAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("content.manage");
  const submissionId = field(formData, "submissionId").trim();
  const recommendation = field(formData, "recommendation").trim();
  const comment = field(formData, "comment").trim();
  if (!submissionId || !(recommendation in recommendationStatus)) {
    redirect("/admin/papers");
  }
  if (comment.length > 2000) redirect("/admin/papers");

  const db = getDb();
  const rows = await db
    .select({
      submission: paperSubmission,
      callSlug: callForPapers.slug,
      callTitle: callForPapers.title,
      userEmail: user.email,
    })
    .from(paperSubmission)
    .innerJoin(callForPapers, eq(paperSubmission.callId, callForPapers.id))
    .leftJoin(user, eq(paperSubmission.userId, user.id))
    .where(eq(paperSubmission.id, submissionId));
  const row = rows[0];
  if (!row) redirect("/admin/papers");

  const status = recommendationStatus[recommendation] ?? "revision";
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx.insert(paperReview).values({
      id: randomUUID(),
      submissionId,
      reviewerId: session.user.id,
      recommendation: recommendation as "accept" | "revise" | "reject",
      comment: nullable(comment),
    });
    await tx
      .update(paperSubmission)
      .set({
        status,
        reviewNote: nullable(comment),
        reviewerId: session.user.id,
        reviewedAt: now,
        updatedAt: now,
      })
      .where(eq(paperSubmission.id, submissionId));
  });

  await writeAudit({
    actorId: session.user.id,
    action: "paper.review",
    targetType: "paper_submission",
    targetId: submissionId,
    diff: { recommendation, status, callId: row.submission.callId },
  });

  const resultText =
    status === "accepted"
      ? "已录用"
      : status === "revision"
        ? "需修改后再提交"
        : "未录用";
  await notifyUser({
    userId: row.submission.userId,
    email: row.userEmail,
    type: "system",
    title: `征文评审结果：${resultText}`,
    body: `您的投稿《${row.submission.title}》（${row.callTitle}）评审结果：${resultText}。${comment ? `评审意见：${comment}` : ""}${
      status === "revision" ? "请前往征文页面修改后重新提交。" : ""
    }`,
    link: `/papers/${row.callSlug}`,
  });
  await emitWebhook("paper.reviewed", {
    submissionId,
    status,
    callSlug: row.callSlug,
    userId: row.submission.userId,
  });

  revalidatePath(`/admin/papers/${row.submission.callId}/submissions`);
  revalidatePath(`/papers/${row.callSlug}`);
  revalidatePath("/member");
  redirect(`/admin/papers/${row.submission.callId}/submissions?ok=reviewed`);
}
