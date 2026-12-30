/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { banner, eq, media } from "@qingjian/core";

import type { ActionState } from "@/lib/admin/action-state";
import { writeAudit } from "@/lib/audit";
import { normalizeBannerLink } from "@/lib/content/normalize-link";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function nullable(value: string | undefined): string | null {
  return value && value.length > 0 ? value : null;
}

const bannerSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, "请填写宣传图标题").max(100, "标题过长"),
  subtitle: z.string().trim().max(300, "副标题过长").optional(),
  imageMediaId: z.string().trim().min(1, "请选择宣传图片（可先在媒体库上传）"),
  linkUrl: z.string().trim().max(500, "链接过长").optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999),
  isActive: z.boolean(),
});

export async function saveBanner(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireAdmin("content.manage");
  const parsed = bannerSchema.safeParse({
    id: field(formData, "id") || undefined,
    title: field(formData, "title"),
    subtitle: field(formData, "subtitle"),
    imageMediaId: field(formData, "imageMediaId"),
    linkUrl: field(formData, "linkUrl"),
    sortOrder: field(formData, "sortOrder") || "0",
    isActive: formData.get("isActive") === "on",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "输入有误" };
  }
  const data = parsed.data;
  const link = normalizeBannerLink(data.linkUrl ?? "");
  if (!link.ok) return { error: link.error };

  const db = getDb();
  try {
    const imageRows = await db
      .select({ id: media.id })
      .from(media)
      .where(eq(media.id, data.imageMediaId));
    if (!imageRows[0]) return { error: "所选图片不存在，请重新选择。" };

    const existingRows = data.id
      ? await db
          .select()
          .from(banner)
          .where(eq(banner.id, data.id))
      : [];
    const existing = existingRows[0];
    if (data.id && !existing) return { error: "宣传图不存在或已被删除" };

    const id = data.id ?? randomUUID();
    const values = {
      title: data.title,
      subtitle: nullable(data.subtitle),
      imageMediaId: data.imageMediaId,
      linkUrl: link.value,
      sortOrder: data.sortOrder,
      isActive: data.isActive,
      updatedAt: new Date(),
    };
    if (data.id) {
      await db.update(banner).set(values).where(eq(banner.id, data.id));
    } else {
      await db.insert(banner).values({ id, ...values, createdBy: session.user.id });
    }
    await writeAudit({
      actorId: session.user.id,
      action: data.id ? "banner.update" : "banner.create",
      targetType: "banner",
      targetId: id,
      diff: { title: data.title, isActive: data.isActive, linkUrl: link.value },
    });
  } catch {
    return { error: "保存失败，请稍后重试" };
  }

  revalidatePath("/admin/banners");
  revalidatePath("/");
  redirect("/admin/banners");
}

export async function deleteBannerAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("content.manage");
  const id = field(formData, "id");
  if (!id) redirect("/admin/banners");
  const db = getDb();
  const rows = await db.select().from(banner).where(eq(banner.id, id));
  const existing = rows[0];
  if (existing) {
    await db.delete(banner).where(eq(banner.id, id));
    await writeAudit({
      actorId: session.user.id,
      action: "banner.delete",
      targetType: "banner",
      targetId: id,
      diff: { title: existing.title },
    });
  }
  revalidatePath("/admin/banners");
  revalidatePath("/");
  redirect("/admin/banners");
}
