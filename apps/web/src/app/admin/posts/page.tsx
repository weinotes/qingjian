/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import { category, desc, eq, post } from "@qingjian/core";

import { deletePostAction } from "@/lib/admin/content-actions";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "文章与公告 · 青简管理后台" };

const statusLabels: Record<string, string> = { draft: "草稿", published: "已发布", archived: "已归档" };

export default async function AdminPostsPage() {
  await requireAdmin("content.manage");
  const rows = await getDb()
    .select({
      id: post.id,
      title: post.title,
      slug: post.slug,
      status: post.status,
      visibility: post.visibility,
      isPinned: post.isPinned,
      publishedAt: post.publishedAt,
      updatedAt: post.updatedAt,
      categoryName: category.name,
    })
    .from(post)
    .leftJoin(category, eq(post.categoryId, category.id))
    .orderBy(desc(post.isPinned), desc(post.updatedAt));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-cn text-2xl font-bold">文章与公告</h1>
          <p className="mt-1 text-sm text-ink/60">共 {rows.length} 篇内容，发布后即在前台可见。</p>
        </div>
        <Link
          href="/admin/posts/new"
          className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
        >
          新建文章
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
          还没有内容。点击「新建文章」发布第一篇公告或文章。
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-col gap-3 rounded-2xl border border-ink/10 bg-white/60 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/admin/posts/${row.id}/edit`}
                    className="font-serif-cn text-lg font-bold hover:text-bamboo"
                  >
                    {row.title}
                  </Link>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      row.status === "published"
                        ? "bg-bamboo/15 text-bamboo"
                        : "bg-ink/10 text-ink/60"
                    }`}
                  >
                    {statusLabels[row.status] ?? row.status}
                  </span>
                  {row.isPinned ? (
                    <span className="rounded-full bg-cinnabar/15 px-2 py-0.5 text-xs font-medium text-cinnabar">
                      置顶
                    </span>
                  ) : null}
                  {row.visibility === "member_only" ? (
                    <span className="rounded-full bg-ink/10 px-2 py-0.5 text-xs font-medium text-ink/60">
                      仅会员
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 truncate text-xs text-ink/55">
                  {row.categoryName ?? "未分类"} · /posts/{row.slug}
                  {row.publishedAt
                    ? ` · 发布于 ${row.publishedAt.toLocaleDateString("zh-CN")}`
                    : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {row.status === "published" && row.visibility === "public" ? (
                  <Link
                    href={`/posts/${row.slug}`}
                    target="_blank"
                    className="rounded-full border border-ink/15 px-3 py-1.5 text-xs text-ink/75 hover:bg-ink/5"
                  >
                    查看
                  </Link>
                ) : null}
                <Link
                  href={`/admin/posts/${row.id}/edit`}
                  className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/80 hover:bg-ink/5"
                >
                  编辑
                </Link>
                <form action={deletePostAction}>
                  <input type="hidden" name="id" value={row.id} />
                  <button
                    type="submit"
                    className="rounded-full border border-cinnabar/30 px-3 py-1.5 text-xs font-medium text-cinnabar hover:bg-cinnabar/10"
                  >
                    删除
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
