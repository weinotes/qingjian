/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { and, category, desc, eq, post } from "@qingjian/core";

import { PortalFooter, PortalHeader, formatDate } from "@/components/portal-chrome";
import { JsonLd } from "@/components/seo/json-ld";
import { getDb } from "@/lib/db";
import { breadcrumbJsonLd, webPageJsonLd } from "@/lib/seo/json-ld";
import { absoluteUrl, buildPageMetadata, siteBaseUrl } from "@/lib/seo/metadata";
import { getSiteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

async function getCategory(slug: string) {
  const rows = await getDb()
    .select()
    .from(category)
    .where(and(eq(category.slug, slug), eq(category.isVisible, true)));
  return rows[0] ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [cat, site] = await Promise.all([getCategory(slug), getSiteConfig()]);
  if (!cat) return { title: `未找到栏目 · ${site.name}` };
  return buildPageMetadata({
    site,
    title: `${cat.name} · ${site.name}`,
    description: cat.description ?? `${site.name}栏目：${cat.name}`,
    path: `/categories/${cat.slug}`,
  });
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [cat, site] = await Promise.all([getCategory(slug), getSiteConfig()]);
  if (!cat) notFound();
  const base = siteBaseUrl();
  const categoryUrl = absoluteUrl(`/categories/${cat.slug}`, base);
  const jsonLd = [
    webPageJsonLd({
      name: cat.name,
      description: cat.description,
      url: categoryUrl,
      siteName: site.name,
      siteUrl: base,
    }),
    breadcrumbJsonLd([
      { name: "首页", url: `${base}/` },
      { name: cat.name, url: categoryUrl },
    ]),
  ];

  const rows = await getDb()
    .select({
      id: post.id,
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      publishedAt: post.publishedAt,
    })
    .from(post)
    .where(
      and(
        eq(post.categoryId, cat.id),
        eq(post.status, "published"),
        eq(post.visibility, "public"),
      ),
    )
    .orderBy(desc(post.isPinned), desc(post.publishedAt));

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <PortalHeader />
      <JsonLd data={jsonLd} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-10 sm:px-8">
        <p className="text-xs font-medium tracking-wide text-bamboo">栏目</p>
        <h1 className="mt-1 font-serif-cn text-3xl font-bold">{cat.name}</h1>
        {cat.description ? <p className="mt-2 text-sm text-ink/60">{cat.description}</p> : null}

        {rows.length === 0 ? (
          <p className="mt-8 rounded-2xl border border-dashed border-ink/20 p-10 text-center text-sm text-ink/60">
            本栏目暂无公开内容。
          </p>
        ) : (
          <ul className="mt-8 space-y-4">
            {rows.map((row) => (
              <li key={row.id} className="rounded-2xl border border-ink/10 bg-white/60 p-5">
                <h2 className="font-serif-cn text-xl font-bold">
                  <Link className="hover:text-bamboo" href={`/posts/${row.slug}`}>
                    {row.title}
                  </Link>
                </h2>
                {row.publishedAt ? (
                  <p className="mt-1 text-xs text-ink/50">{formatDate(row.publishedAt)}</p>
                ) : null}
                {row.excerpt ? (
                  <p className="mt-2 line-clamp-2 text-sm text-ink/70">{row.excerpt}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-10 text-sm">
          <Link className="text-bamboo hover:underline" href="/posts">
            ← 全部文章与公告
          </Link>
        </p>
      </main>
      <PortalFooter />
    </div>
  );
}
