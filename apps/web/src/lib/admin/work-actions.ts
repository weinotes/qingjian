/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { eq, memberWork } from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { discardMedia } from "@/lib/media-store";
import { requireAdmin } from "@/lib/session";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function reviewWorkAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("content.manage");
  const id = field(formData, "id").trim();
  const decision = field(formData, "decision").trim() === "approve" ? "approve" : "reject";
  const note = field(formData, "note").trim().slice(0, 500);
  if (!id) redirect("/admin/works");

  const db = getDb();
  const rows = await db.select().from(memberWork).where(eq(memberWork.id, id));
  const existing = rows[0];
  if (!existing) redirect("/admin/works");

  const now = new Date();
  const status = decision === "approve" ? "published" : "rejected";
  await db
    .update(memberWork)
    .set({
      status,
      reviewNote: note || null,
      reviewerId: session.user.id,
      reviewedAt: now,
      publishedAt: decision === "approve" ? (existing.publishedAt ?? now) : null,
      updatedAt: now,
    })
    .where(eq(memberWork.id, id));

  await writeAudit({
    actorId: session.user.id,
    action: "member_work.review",
    targetType: "member_work",
    targetId: id,
    diff: { title: existing.title, status, note: note || null },
  });

  revalidatePath("/admin/works");
  revalidatePath("/works");
  revalidatePath(`/works/${id}`);
  revalidatePath("/");
  revalidatePath("/member/works");
  redirect("/admin/works?ok=reviewed");
}

export async function deleteWorkAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("content.manage");
  const id = field(formData, "id").trim();
  if (!id) redirect("/admin/works");
  const db = getDb();
  const rows = await db.select().from(memberWork).where(eq(memberWork.id, id));
  const existing = rows[0];
  if (existing) {
    await db.delete(memberWork).where(eq(memberWork.id, id));
    if (existing.coverMediaId) {
      await discardMedia(existing.coverMediaId).catch(() => undefined);
    }
    await writeAudit({
      actorId: session.user.id,
      action: "member_work.delete_admin",
      targetType: "member_work",
      targetId: id,
      diff: { title: existing.title, authorName: existing.authorName },
    });
  }
  revalidatePath("/admin/works");
  revalidatePath("/works");
  revalidatePath(`/works/${id}`);
  revalidatePath("/");
  revalidatePath("/member/works");
  redirect("/admin/works?deleted=1");
}
