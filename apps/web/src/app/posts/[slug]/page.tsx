/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  and,
  category,
  eq,
  media,
  member,
  post,
  renderMarkdown,
  user as userTable,
} from "@qingjian/core";

import { PortalFooter, PortalHeader, formatDate } from "@/components/portal-chrome";
import { JsonLd } from "@/components/seo/json-ld";
import { getDb } from "@/lib/db";
import { articleJsonLd, breadcrumbJsonLd } from "@/lib/seo/json-ld";
import { absoluteUrl, buildPageMetadata, siteBaseUrl } from "@/lib/seo/metadata";
import { getSessionUser } from "@/lib/session";
import { getSiteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

async function getPost(slug: string) {
  const rows = await getDb()
    .select({
      post: post,
      categoryName: category.name,
      categorySlug: category.slug,
      coverKey: media.storageKey,
      authorName: userTable.name,
    })
    .from(post)
    .leftJoin(category, eq(post.categoryId, category.id))
    .leftJoin(media, eq(post.coverMediaId, media.id))
    .leftJoin(userTable, eq(post.authorId, userTable.id))
    .where(and(eq(post.slug, slug), eq(post.status, "published")));
  return rows[0] ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [row, site] = await Promise.all([getPost(slug), getSiteConfig()]);
  if (!row) return { title: `未找到内容 · ${site.name}` };
  const isMemberOnly = row.post.visibility === "member_only";
  return buildPageMetadata({
    site,
    title: `${row.post.seoTitle ?? row.post.title} · ${site.name}`,
    description: isMemberOnly
      ? "会员专属内容，仅对有效会员开放。"
      : (row.post.seoDescription ?? row.post.excerpt ?? undefined),
    path: `/posts/${row.post.slug}`,
    imagePath: row.coverKey ? `/uploads/${row.coverKey}` : null,
    type: "article",
    publishedTime: row.post.publishedAt ? row.post.publishedAt.toISOString() : null,
    modifiedTime: row.post.updatedAt.toISOString(),
    authors: row.authorName ? [row.authorName] : undefined,
    robots: isMemberOnly ? { index: false, follow: false } : undefined,
  });
}

function todayShanghai(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
}

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const row = await getPost(slug);
  if (!row || (row.post.visibility !== "public" && row.post.visibility !== "member_only")) {
    notFound();
  }

  if (row.post.visibility === "member_only") {
    const user = await getSessionUser();
    let memberActive = false;
    if (user) {
      const memberRows = await getDb().select().from(member).where(eq(member.userId, user.id));
      const record = memberRows[0];
      memberActive = Boolean(
        record &&
          record.status === "active" &&
          record.validUntil &&
          record.validUntil >= todayShanghai(),
      );
    }
    if (!memberActive) {
      return (
        <div className="flex min-h-dvh flex-col bg-paper">
          <PortalHeader />
          <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-16 sm:px-8">
            <span className="rounded-full bg-cinnabar/15 px-2.5 py-1 text-xs font-medium text-cinnabar">
              会员专享
            </span>
            <h1 className="mt-3 font-serif-cn text-3xl leading-snug font-bold">{row.post.title}</h1>
            <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6 text-sm leading-relaxed text-ink/70">
              {user ? (
                <>
                  <p>此内容仅对有效会员开放。您当前的账号尚未开通有效会员，或会费已过期。</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Link
                      href="/member"
                      className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
                    >
                      前往会员中心
                    </Link>
                    <Link
                      href="/member/orders"
                      className="inline-flex h-10 items-center rounded-full border border-ink/20 px-5 text-sm font-medium text-ink/80 hover:bg-ink/5"
                    >
                      查看会费订单
                    </Link>
                    <Link
                      href="/member/apply"
                      className="inline-flex h-10 items-center rounded-full border border-ink/20 px-5 text-sm font-medium text-ink/80 hover:bg-ink/5"
                    >
                      申请入会
                    </Link>
                  </div>
                </>
              ) : (
                <>
                  <p>此内容仅对有效会员开放，请先登录会员账号后阅读。</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Link
                      href="/login"
                      className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
                    >
                      登录
                    </Link>
                    <Link
                      href="/register"
                      className="inline-flex h-10 items-center rounded-full border border-ink/20 px-5 text-sm font-medium text-ink/80 hover:bg-ink/5"
                    >
                      注册账号
                    </Link>
                  </div>
                </>
              )}
            </div>
          </main>
          <PortalFooter />
        </div>
      );
    }
  }

  const site = await getSiteConfig();
  const base = siteBaseUrl();
  const articleUrl = absoluteUrl(`/posts/${row.post.slug}`, base);
  const jsonLd = [
    articleJsonLd({
      title: row.post.title,
      description: row.post.seoDescription ?? row.post.excerpt ?? undefined,
      url: articleUrl,
      imageUrl: row.coverKey ? absoluteUrl(`/uploads/${row.coverKey}`, base) : null,
      datePublished: row.post.publishedAt,
      dateModified: row.post.updatedAt,
      authorName: row.authorName,
      siteName: site.name,
      logoUrl: absoluteUrl("/icons/icon-512.png", base),
    }),
    breadcrumbJsonLd([
      { name: "首页", url: `${base}/` },
      { name: "文章与公告", url: `${base}/posts` },
      { name: row.post.title, url: articleUrl },
    ]),
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <PortalHeader />
      <JsonLd data={jsonLd} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-10 sm:px-8">
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink/55">
          {row.post.visibility === "member_only" ? (
            <span className="rounded-full bg-cinnabar/15 px-2 py-0.5 font-medium text-cinnabar">
              会员专享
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
          {row.post.publishedAt ? <span>{formatDate(row.post.publishedAt)}</span> : null}
          {row.authorName ? <span>作者：{row.authorName}</span> : null}
          {row.post.updatedAt.getTime() - (row.post.publishedAt?.getTime() ?? row.post.updatedAt.getTime()) > 60000 ? (
            <span>更新于 {formatDate(row.post.updatedAt)}</span>
          ) : null}
        </div>
        <h1 className="mt-3 font-serif-cn text-3xl leading-snug font-bold sm:text-4xl">
          {row.post.title}
        </h1>
        {row.post.excerpt ? (
          <p className="mt-4 border-l-2 border-cinnabar/60 pl-4 text-base leading-relaxed text-ink/65">
            {row.post.excerpt}
          </p>
        ) : null}
        {row.coverKey ? (
          <div className="mt-6 overflow-hidden rounded-2xl border border-ink/10 bg-white/40">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/uploads/${row.coverKey}`}
              alt={row.post.title}
              loading="lazy"
              decoding="async"
              className="max-h-96 w-full object-cover"
            />
          </div>
        ) : null}
        <div
          className="rich-text mt-6"
          dangerouslySetInnerHTML={{ __html: renderMarkdown(row.post.content) }}
        />
        <p className="mt-12 text-sm">
          <Link className="text-bamboo hover:underline" href="/posts">
            ← 返回文章与公告
          </Link>
        </p>
      </main>
      <PortalFooter />
    </div>
  );
}
