/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { asc, category, eq, post } from "@qingjian/core";

import { PostForm } from "@/components/admin/post-form";
import { getDb } from "@/lib/db";
import { getMediaOptions } from "@/lib/media-options";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "编辑文章 · 青简管理后台" };

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("content.manage");
  const { id } = await params;
  const db = getDb();
  const [postRows, categories, media] = await Promise.all([
    db.select().from(post).where(eq(post.id, id)),
    db.select({ id: category.id, name: category.name }).from(category).orderBy(asc(category.sortOrder)),
    getMediaOptions(),
  ]);
  const existing = postRows[0];
  if (!existing) notFound();

  return (
    <div className="max-w-3xl">
      <h1 className="font-serif-cn text-2xl font-bold">编辑文章</h1>
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <PostForm
          categories={categories}
          media={media}
          post={{
            id: existing.id,
            title: existing.title,
            slug: existing.slug,
            categoryId: existing.categoryId ?? "",
            coverMediaId: existing.coverMediaId ?? "",
            excerpt: existing.excerpt ?? "",
            content: existing.content,
            status: existing.status === "published" ? "published" : "draft",
            visibility: existing.visibility,
            isPinned: existing.isPinned,
            seoTitle: existing.seoTitle ?? "",
            seoDescription: existing.seoDescription ?? "",
          }}
        />
      </div>
    </div>
  );
}
