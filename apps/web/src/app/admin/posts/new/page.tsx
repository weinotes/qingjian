/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import { asc, category } from "@qingjian/core";

import { PostForm } from "@/components/admin/post-form";
import { getDb } from "@/lib/db";
import { getMediaOptions } from "@/lib/media-options";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "新建文章 · 青简管理后台" };

export default async function NewPostPage() {
  await requireAdmin("content.manage");
  const db = getDb();
  const [categories, media] = await Promise.all([
    db
      .select({ id: category.id, name: category.name })
      .from(category)
      .orderBy(asc(category.sortOrder), asc(category.name)),
    getMediaOptions(),
  ]);

  return (
    <div className="max-w-3xl">
      <h1 className="font-serif-cn text-2xl font-bold">新建文章 / 公告</h1>
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <PostForm categories={categories} media={media} />
      </div>
    </div>
  );
}
