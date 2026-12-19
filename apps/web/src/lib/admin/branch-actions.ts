/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { branch, buildFallbackSlug, eq, isValidSlug, slugifyAscii } from "@qingjian/core";

import type { ActionState } from "@/lib/admin/action-state";
import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function nullable(value: string | undefined): string | null {
  return value && value.length > 0 ? value : null;
}

const branchSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "请填写分支机构名称").max(100, "名称过长"),
  slug: z.string().trim().optional(),
  description: z.string().trim().max(300, "简介过长").optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999),
  isActive: z.boolean(),
});

export async function saveBranch(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireAdmin("members.edit");
  const parsed = branchSchema.safeParse({
    id: field(formData, "id") || undefined,
    name: field(formData, "name"),
    slug: field(formData, "slug"),
    description: field(formData, "description"),
    sortOrder: field(formData, "sortOrder") || "0",
    isActive: formData.get("isActive") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "输入有误" };
  const data = parsed.data;

  let slug: string;
  if ((data.slug ?? "").trim().length > 0) {
    slug = slugifyAscii(data.slug ?? "");
    if (!isValidSlug(slug)) return { error: "Slug 仅支持英文字母、数字与连字符" };
  } else {
    slug = buildFallbackSlug("branch", randomUUID());
  }

  const db = getDb();
  try {
    const existingRows = data.id
      ? await db.select().from(branch).where(eq(branch.id, data.id))
      : [];
    const existing = existingRows[0];
    if (data.id && !existing) return { error: "分支机构不存在或已被删除" };

    const slugRows = await db.select({ id: branch.id }).from(branch).where(eq(branch.slug, slug));
    if (slugRows[0] && slugRows[0].id !== data.id) return { error: "该 Slug 已被其他分支机构使用" };

    const id = data.id ?? randomUUID();
    const values = {
      name: data.name,
      slug,
      description: nullable(data.description),
      sortOrder: data.sortOrder,
      isActive: data.isActive,
      updatedAt: new Date(),
    };
    if (data.id) {
      await db.update(branch).set(values).where(eq(branch.id, data.id));
    } else {
      await db.insert(branch).values({ id, ...values });
    }
    await writeAudit({
      actorId: session.user.id,
      action: data.id ? "branch.update" : "branch.create",
      targetType: "branch",
      targetId: id,
      diff: { name: data.name, slug, isActive: data.isActive },
    });
  } catch {
    return { error: "保存失败，请稍后重试" };
  }

  revalidatePath("/admin/branches");
  revalidatePath("/admin/members");
  redirect("/admin/branches");
}

export async function deleteBranchAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("members.edit");
  const id = field(formData, "id");
  if (!id) redirect("/admin/branches");
  const db = getDb();
  const rows = await db.select().from(branch).where(eq(branch.id, id));
  const existing = rows[0];
  if (existing) {
    await db.delete(branch).where(eq(branch.id, id));
    await writeAudit({
      actorId: session.user.id,
      action: "branch.delete",
      targetType: "branch",
      targetId: id,
      diff: { name: existing.name, slug: existing.slug },
    });
  }
  revalidatePath("/admin/branches");
  revalidatePath("/admin/members");
  redirect("/admin/branches");
}
