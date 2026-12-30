/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import { and, category, desc, eq, media, post } from "@qingjian/core";

import { PortalFooter, PortalHeader, formatDate } from "@/components/portal-chrome";
import { getDb } from "@/lib/db";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { getOrgTerm, getSiteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteConfig();
  return buildPageMetadata({
    site,
    title: `文章与公告 · ${site.name}`,
    description: `${site.name}的通知、公告与最新动态。`,
    path: "/posts",
  });
}

export default async function PostsPage() {
  const [rows, orgTerm] = await Promise.all([
    getDb()
      .select({
        id: post.id,
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt,
        publishedAt: post.publishedAt,
        isPinned: post.isPinned,
        categoryName: category.name,
        categorySlug: category.slug,
        coverKey: media.storageKey,
      })
      .from(post)
      .leftJoin(category, eq(post.categoryId, category.id))
      .leftJoin(media, eq(post.coverMediaId, media.id))
      .where(and(eq(post.status, "published"), eq(post.visibility, "public")))
      .orderBy(desc(post.isPinned), desc(post.publishedAt)),
    getOrgTerm(),
  ]);

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <PortalHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-8">
        <h1 className="font-serif-cn text-3xl font-bold">文章与公告</h1>
        <p className="mt-2 text-sm text-ink/60">{orgTerm}的通知、公告与最新动态。</p>
        {rows.length === 0 ? (
          <p className="mt-10 rounded-2xl border border-dashed border-ink/20 p-10 text-center text-sm text-ink/60">
            暂无公开内容。
          </p>
        ) : (
          <ul className="mt-8 space-y-4">
            {rows.map((row) => (
              <li
                key={row.id}
                className="flex gap-4 rounded-2xl border border-ink/10 bg-white/60 p-5 transition-shadow hover:shadow-md hover:shadow-ink/5"
              >
                {row.coverKey ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/uploads/${row.coverKey}`}
                    alt={row.title}
                    loading="lazy"
                    className="hidden h-24 w-36 shrink-0 rounded-xl object-cover sm:block"
                  />
                ) : null}
                <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink/55">
                  {row.isPinned ? (
                    <span className="rounded-full bg-cinnabar/15 px-2 py-0.5 font-medium text-cinnabar">
                      置顶
                    </span>
                  ) : null}
                  {row.categorySlug && row.categoryName ? (
                    <Link
                      href={`/categories/${row.categorySlug}`}
                      className="rounded-full bg-bamboo/10 px-2 py-0.5 font-medium text-bamboo"
                    >
                      {row.categoryName}
                    </Link>
                  ) : null}
                  {row.publishedAt ? <span>{formatDate(row.publishedAt)}</span> : null}
                </div>
                <h2 className="mt-2 font-serif-cn text-xl font-bold">
                  <Link className="transition-colors hover:text-bamboo" href={`/posts/${row.slug}`}>
                    {row.title}
                  </Link>
                </h2>
                {row.excerpt ? (
                  <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink/70">
                    {row.excerpt}
                  </p>
                ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
      <PortalFooter />
    </div>
  );
}
