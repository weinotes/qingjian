/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { eq, member, memberWork } from "@qingjian/core";

import type { ActionState } from "@/lib/admin/action-state";
import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { discardMedia, storeImageUpload } from "@/lib/media-store";
import { requireUser } from "@/lib/session";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

const workSchema = z.object({
  title: z.string().trim().min(1, "请填写作品标题").max(100, "标题过长"),
  workType: z.enum(["poetry", "calligraphy", "painting", "other"]),
  content: z.string().trim().max(8000, "作品内容过长（最多 8000 字）").optional(),
});

export async function submitWorkAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser("/member/works");
  const parsed = workSchema.safeParse({
    title: field(formData, "title"),
    workType: field(formData, "workType"),
    content: field(formData, "content"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "输入有误" };
  }
  const data = parsed.data;

  const db = getDb();
  const memberRows = await db
    .select({ id: member.id, name: member.name })
    .from(member)
    .where(eq(member.userId, user.id));
  const record = memberRows[0];
  if (!record) {
    return { error: "请先提交入会申请并通过审核后，再发布作品。" };
  }

  let cover: { id: string; filename: string } | null = null;
  const file = formData.get("cover");
  if (file instanceof File && file.size > 0) {
    const stored = await storeImageUpload(file, user.id);
    if (!stored.ok) return { error: stored.error };
    cover = stored.media;
  }
  const content = data.content ?? "";
  if (!content && !cover) {
    return { error: "请填写作品正文或上传作品图片（至少一项）。" };
  }

  const id = randomUUID();
  try {
    await db.insert(memberWork).values({
      id,
      userId: user.id,
      memberId: record.id,
      authorName: record.name,
      title: data.title,
      workType: data.workType,
      content,
      coverMediaId: cover?.id ?? null,
      status: "pending",
    });
  } catch {
    if (cover) await discardMedia(cover.id).catch(() => undefined);
    return { error: "提交失败，请稍后重试。" };
  }

  await writeAudit({
    actorId: user.id,
    action: "member_work.submit",
    targetType: "member_work",
    targetId: id,
    diff: { title: data.title, workType: data.workType, hasCover: Boolean(cover) },
  });

  revalidatePath("/member/works");
  revalidatePath("/admin/works");
  redirect("/member/works?submitted=1");
}

export async function deleteOwnWorkAction(formData: FormData): Promise<void> {
  const user = await requireUser("/member/works");
  const id = field(formData, "id").trim();
  if (!id) redirect("/member/works");
  const db = getDb();
  const rows = await db.select().from(memberWork).where(eq(memberWork.id, id));
  const existing = rows[0];
  if (!existing || existing.userId !== user.id) redirect("/member/works");
  if (existing.status === "published") redirect("/member/works?error=published");

  await db.delete(memberWork).where(eq(memberWork.id, id));
  if (existing.coverMediaId) {
    await discardMedia(existing.coverMediaId).catch(() => undefined);
  }
  await writeAudit({
    actorId: user.id,
    action: "member_work.delete",
    targetType: "member_work",
    targetId: id,
    diff: { title: existing.title },
  });
  revalidatePath("/member/works");
  revalidatePath("/admin/works");
  redirect("/member/works?deleted=1");
}
