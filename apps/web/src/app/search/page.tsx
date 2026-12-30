/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import {
  activity,
  and,
  callForPapers,
  desc,
  eq,
  ilike,
  inArray,
  or,
  page,
  post,
} from "@qingjian/core";

import { PortalFooter, PortalHeader } from "@/components/portal-chrome";
import { getDb } from "@/lib/db";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { getSiteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteConfig();
  return buildPageMetadata({
    site,
    title: `站内搜索 · ${site.name}`,
    description: `搜索${site.name}的文章、公告、单页、活动与征文。`,
    path: "/search",
    robots: { index: false, follow: true },
  });
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

function snippet(value: string | null | undefined, length = 90): string {
  const text = (value ?? "")
    .replace(/[#>*`[\]()!_-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > length ? `${text.slice(0, length)}…` : text;
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const keyword = (q ?? "").trim().slice(0, 100);
  const like = `%${escapeLike(keyword)}%`;
  const db = getDb();

  let results:
    | {
        posts: { slug: string; title: string; excerpt: string | null; content: string }[];
        pages: { slug: string; title: string; content: string }[];
        activities: { slug: string; title: string; summary: string | null; content: string }[];
        papers: { slug: string; title: string; summary: string | null }[];
      }
    | null = null;

  if (keyword) {
    const [posts, pages, activities, papers] = await Promise.all([
      db
        .select({ slug: post.slug, title: post.title, excerpt: post.excerpt, content: post.content })
        .from(post)
        .where(
          and(
            eq(post.status, "published"),
            eq(post.visibility, "public"),
            or(ilike(post.title, like), ilike(post.excerpt, like), ilike(post.content, like)),
          ),
        )
        .orderBy(desc(post.publishedAt))
        .limit(20),
      db
        .select({ slug: page.slug, title: page.title, content: page.content })
        .from(page)
        .where(
          and(eq(page.status, "published"), or(ilike(page.title, like), ilike(page.content, like))),
        )
        .limit(20),
      db
        .select({
          slug: activity.slug,
          title: activity.title,
          summary: activity.summary,
          content: activity.content,
        })
        .from(activity)
        .where(
          and(
            inArray(activity.status, ["published", "registration_closed"]),
            or(
              ilike(activity.title, like),
              ilike(activity.summary, like),
              ilike(activity.content, like),
            ),
          ),
        )
        .limit(20),
      db
        .select({
          slug: callForPapers.slug,
          title: callForPapers.title,
          summary: callForPapers.summary,
        })
        .from(callForPapers)
        .where(
          and(
            inArray(callForPapers.status, ["open", "closed"]),
            or(
              ilike(callForPapers.title, like),
              ilike(callForPapers.summary, like),
              ilike(callForPapers.content, like),
            ),
          ),
        )
        .limit(20),
    ]);
    results = { posts, pages, activities, papers };
  }

  const total = results
    ? results.posts.length + results.pages.length + results.activities.length + results.papers.length
    : 0;

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <PortalHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-8">
        <h1 className="font-serif-cn text-3xl font-bold">站内搜索</h1>
        <form action="/search" className="mt-5 flex flex-wrap items-center gap-2">
          <input
            name="q"
            defaultValue={keyword}
            placeholder="输入关键词，搜索文章、公告、单页、活动与征文"
            aria-label="搜索关键词"
            className="h-11 min-w-0 flex-1 rounded-full border border-ink/15 bg-white px-4 text-sm outline-none focus:border-bamboo"
          />
          <button
            type="submit"
            className="inline-flex h-11 items-center rounded-full bg-ink px-6 text-sm font-semibold text-paper hover:bg-ink/90"
          >
            搜索
          </button>
        </form>

        {!keyword ? (
          <p className="mt-10 rounded-2xl border border-dashed border-ink/20 p-10 text-center text-sm text-ink/60">
            请输入关键词开始搜索。
          </p>
        ) : total === 0 ? (
          <p className="mt-10 rounded-2xl border border-dashed border-ink/20 p-10 text-center text-sm text-ink/60">
            没有找到与「{keyword}」相关的内容。
          </p>
        ) : (
          <div className="mt-8 space-y-8">
            <p className="text-sm text-ink/60">
              与「{keyword}」相关的内容共 {total} 条。
            </p>

            {results && results.posts.length > 0 ? (
              <section>
                <h2 className="font-serif-cn text-xl font-bold">文章与公告</h2>
                <ul className="mt-3 space-y-3">
                  {results.posts.map((item) => (
                    <li key={item.slug} className="rounded-2xl border border-ink/10 bg-white/60 p-4">
                      <Link className="font-medium text-ink hover:text-bamboo" href={`/posts/${item.slug}`}>
                        {item.title}
                      </Link>
                      <p className="mt-1 text-xs leading-relaxed text-ink/55">
                        {snippet(item.excerpt || item.content)}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {results && results.pages.length > 0 ? (
              <section>
                <h2 className="font-serif-cn text-xl font-bold">单页</h2>
                <ul className="mt-3 space-y-3">
                  {results.pages.map((item) => (
                    <li key={item.slug} className="rounded-2xl border border-ink/10 bg-white/60 p-4">
                      <Link className="font-medium text-ink hover:text-bamboo" href={`/pages/${item.slug}`}>
                        {item.title}
                      </Link>
                      <p className="mt-1 text-xs leading-relaxed text-ink/55">{snippet(item.content)}</p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {results && results.activities.length > 0 ? (
              <section>
                <h2 className="font-serif-cn text-xl font-bold">活动</h2>
                <ul className="mt-3 space-y-3">
                  {results.activities.map((item) => (
                    <li key={item.slug} className="rounded-2xl border border-ink/10 bg-white/60 p-4">
                      <Link className="font-medium text-ink hover:text-bamboo" href={`/activities/${item.slug}`}>
                        {item.title}
                      </Link>
                      <p className="mt-1 text-xs leading-relaxed text-ink/55">
                        {snippet(item.summary || item.content)}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {results && results.papers.length > 0 ? (
              <section>
                <h2 className="font-serif-cn text-xl font-bold">征文</h2>
                <ul className="mt-3 space-y-3">
                  {results.papers.map((item) => (
                    <li key={item.slug} className="rounded-2xl border border-ink/10 bg-white/60 p-4">
                      <Link className="font-medium text-ink hover:text-bamboo" href={`/papers/${item.slug}`}>
                        {item.title}
                      </Link>
                      {item.summary ? (
                        <p className="mt-1 text-xs leading-relaxed text-ink/55">{snippet(item.summary)}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        )}
      </main>
      <PortalFooter />
    </div>
  );
}
