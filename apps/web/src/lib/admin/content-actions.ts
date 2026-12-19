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
  buildFallbackSlug,
  category,
  eq,
  isValidSlug,
  page,
  post,
  slugifyAscii,
} from "@qingjian/core";

import type { ActionState } from "@/lib/admin/action-state";
import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

const optionalText = (max: number) => z.string().trim().max(max).optional();

const categorySchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "请填写栏目名称").max(100, "栏目名称过长"),
  slug: z.string().trim().optional(),
  description: optionalText(500),
  sortOrder: z.coerce.number().int().min(0).max(9999),
  isVisible: z.boolean(),
});

const postSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, "请填写标题").max(200, "标题过长"),
  slug: z.string().trim().optional(),
  categoryId: z.string().optional(),
  coverMediaId: z.string().optional(),
  excerpt: optionalText(500),
  content: z.string().trim().min(1, "请填写正文"),
  status: z.enum(["draft", "published"]),
  visibility: z.enum(["public", "member_only"]),
  isPinned: z.boolean(),
  seoTitle: optionalText(200),
  seoDescription: optionalText(500),
});

const pageSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, "请填写页面标题").max(200, "标题过长"),
  slug: z.string().trim().optional(),
  content: z.string().trim().min(1, "请填写页面正文"),
  status: z.enum(["draft", "published"]),
  seoTitle: optionalText(200),
  seoDescription: optionalText(500),
});

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function nullable(value: string | undefined): string | null {
  return value && value.length > 0 ? value : null;
}

function resolveSlug(
  rawSlug: string,
  fallbackPrefix: string,
): { slug: string } | { error: string } {
  if (rawSlug.trim().length > 0) {
    const normalized = slugifyAscii(rawSlug);
    if (!isValidSlug(normalized)) {
      return { error: "Slug 仅支持英文字母、数字与连字符，例如 about-2026" };
    }
    return { slug: normalized };
  }
  return { slug: buildFallbackSlug(fallbackPrefix, randomUUID()) };
}

export async function saveCategory(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireAdmin("content.manage");
  const parsed = categorySchema.safeParse({
    id: field(formData, "id") || undefined,
    name: field(formData, "name"),
    slug: field(formData, "slug"),
    description: field(formData, "description"),
    sortOrder: field(formData, "sortOrder") || "0",
    isVisible: formData.get("isVisible") === "on",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "输入有误" };
  }
  const data = parsed.data;
  const resolved = resolveSlug(data.slug ?? "", data.name);
  if ("error" in resolved) return { error: resolved.error };
  const slug = resolved.slug;

  const db = getDb();
  try {
    const existingSlug = await db
      .select({ id: category.id })
      .from(category)
      .where(eq(category.slug, slug));
    if (existingSlug[0] && existingSlug[0].id !== data.id) {
      return { error: "该 Slug 已被其他栏目使用" };
    }

    const id = data.id ?? randomUUID();
    if (data.id) {
      await db
        .update(category)
        .set({
          name: data.name,
          slug,
          description: nullable(data.description),
          sortOrder: data.sortOrder,
          isVisible: data.isVisible,
          updatedAt: new Date(),
        })
        .where(eq(category.id, data.id));
    } else {
      await db.insert(category).values({
        id,
        name: data.name,
        slug,
        description: nullable(data.description),
        sortOrder: data.sortOrder,
        isVisible: data.isVisible,
      });
    }
    await writeAudit({
      actorId: session.user.id,
      action: data.id ? "category.update" : "category.create",
      targetType: "category",
      targetId: id,
      diff: { name: data.name, slug },
    });
  } catch {
    return { error: "保存失败，请稍后重试" };
  }

  revalidatePath("/admin/categories");
  revalidatePath(`/categories/${slug}`);
  revalidatePath("/");
  redirect("/admin/categories");
}

export async function deleteCategoryAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("content.manage");
  const id = field(formData, "id");
  if (!id) redirect("/admin/categories");
  const db = getDb();
  const existing = await db.select().from(category).where(eq(category.id, id));
  await db.delete(category).where(eq(category.id, id));
  await writeAudit({
    actorId: session.user.id,
    action: "category.delete",
    targetType: "category",
    targetId: id,
    diff: existing[0] ? { name: existing[0].name, slug: existing[0].slug } : null,
  });
  revalidatePath("/admin/categories");
  revalidatePath("/");
  if (existing[0]) revalidatePath(`/categories/${existing[0].slug}`);
  redirect("/admin/categories");
}

export async function savePost(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireAdmin("content.manage");
  const parsed = postSchema.safeParse({
    id: field(formData, "id") || undefined,
    title: field(formData, "title"),
    slug: field(formData, "slug"),
    categoryId: field(formData, "categoryId"),
    coverMediaId: field(formData, "coverMediaId"),
    excerpt: field(formData, "excerpt"),
    content: field(formData, "content"),
    status: field(formData, "status") || "draft",
    visibility: field(formData, "visibility") || "public",
    isPinned: formData.get("isPinned") === "on",
    seoTitle: field(formData, "seoTitle"),
    seoDescription: field(formData, "seoDescription"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "输入有误" };
  }
  const data = parsed.data;
  const resolved = resolveSlug(data.slug ?? "", "post");
  if ("error" in resolved) return { error: resolved.error };
  const slug = resolved.slug;
  const db = getDb();

  try {
    const existingRows = data.id
      ? await db.select().from(post).where(eq(post.id, data.id))
      : [];
    const existing = existingRows[0];
    if (data.id && !existing) return { error: "文章不存在或已被删除" };

    const slugRows = await db.select({ id: post.id }).from(post).where(eq(post.slug, slug));
    if (slugRows[0] && slugRows[0].id !== data.id) {
      return { error: "该 Slug 已被其他文章使用" };
    }

    const id = data.id ?? randomUUID();
    const publishedAt =
      data.status === "published" ? (existing?.publishedAt ?? new Date()) : (existing?.publishedAt ?? null);

    const values = {
      categoryId: nullable(data.categoryId),
      coverMediaId: nullable(data.coverMediaId),
      title: data.title,
      slug,
      excerpt: nullable(data.excerpt),
      content: data.content,
      status: data.status,
      visibility: data.visibility,
      isPinned: data.isPinned,
      publishedAt,
      authorId: session.user.id,
      seoTitle: nullable(data.seoTitle),
      seoDescription: nullable(data.seoDescription),
      updatedAt: new Date(),
    };

    if (data.id) {
      await db.update(post).set(values).where(eq(post.id, data.id));
    } else {
      await db.insert(post).values({ id, ...values });
    }

    await writeAudit({
      actorId: session.user.id,
      action: data.id ? "post.update" : "post.create",
      targetType: "post",
      targetId: id,
      diff: { title: data.title, slug, status: data.status },
    });

    if (existing && existing.slug !== slug) {
      revalidatePath(`/posts/${existing.slug}`);
    }
  } catch {
    return { error: "保存失败，请稍后重试" };
  }

  revalidatePath("/admin/posts");
  revalidatePath("/posts");
  revalidatePath("/");
  revalidatePath(`/posts/${slug}`);
  redirect("/admin/posts");
}

export async function deletePostAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("content.manage");
  const id = field(formData, "id");
  if (!id) redirect("/admin/posts");
  const db = getDb();
  const existing = await db.select().from(post).where(eq(post.id, id));
  await db.delete(post).where(eq(post.id, id));
  await writeAudit({
    actorId: session.user.id,
    action: "post.delete",
    targetType: "post",
    targetId: id,
    diff: existing[0] ? { title: existing[0].title, slug: existing[0].slug } : null,
  });
  revalidatePath("/admin/posts");
  revalidatePath("/posts");
  revalidatePath("/");
  if (existing[0]) revalidatePath(`/posts/${existing[0].slug}`);
  redirect("/admin/posts");
}

export async function savePage(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireAdmin("content.manage");
  const parsed = pageSchema.safeParse({
    id: field(formData, "id") || undefined,
    title: field(formData, "title"),
    slug: field(formData, "slug"),
    content: field(formData, "content"),
    status: field(formData, "status") || "draft",
    seoTitle: field(formData, "seoTitle"),
    seoDescription: field(formData, "seoDescription"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "输入有误" };
  }
  const data = parsed.data;
  const resolved = resolveSlug(data.slug ?? "", "page");
  if ("error" in resolved) return { error: resolved.error };
  const slug = resolved.slug;
  const db = getDb();

  try {
    const existingRows = data.id
      ? await db.select().from(page).where(eq(page.id, data.id))
      : [];
    const existing = existingRows[0];
    if (data.id && !existing) return { error: "页面不存在或已被删除" };

    const slugRows = await db.select({ id: page.id }).from(page).where(eq(page.slug, slug));
    if (slugRows[0] && slugRows[0].id !== data.id) {
      return { error: "该 Slug 已被其他单页使用" };
    }

    const id = data.id ?? randomUUID();
    const values = {
      title: data.title,
      slug,
      content: data.content,
      status: data.status,
      seoTitle: nullable(data.seoTitle),
      seoDescription: nullable(data.seoDescription),
      updatedBy: session.user.id,
      updatedAt: new Date(),
    };

    if (data.id) {
      await db.update(page).set(values).where(eq(page.id, data.id));
    } else {
      await db.insert(page).values({ id, ...values });
    }

    await writeAudit({
      actorId: session.user.id,
      action: data.id ? "page.update" : "page.create",
      targetType: "page",
      targetId: id,
      diff: { title: data.title, slug, status: data.status },
    });

    if (existing && existing.slug !== slug) {
      revalidatePath(`/pages/${existing.slug}`);
    }
  } catch {
    return { error: "保存失败，请稍后重试" };
  }

  revalidatePath("/admin/pages");
  revalidatePath(`/pages/${slug}`);
  redirect("/admin/pages");
}

export async function deletePageAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("content.manage");
  const id = field(formData, "id");
  if (!id) redirect("/admin/pages");
  const db = getDb();
  const existing = await db.select().from(page).where(eq(page.id, id));
  await db.delete(page).where(eq(page.id, id));
  await writeAudit({
    actorId: session.user.id,
    action: "page.delete",
    targetType: "page",
    targetId: id,
    diff: existing[0] ? { title: existing[0].title, slug: existing[0].slug } : null,
  });
  revalidatePath("/admin/pages");
  if (existing[0]) revalidatePath(`/pages/${existing[0].slug}`);
  redirect("/admin/pages");
}
