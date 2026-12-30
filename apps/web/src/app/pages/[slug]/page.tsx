/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { and, eq, page, renderMarkdown } from "@qingjian/core";

import { PortalFooter, PortalHeader } from "@/components/portal-chrome";
import { JsonLd } from "@/components/seo/json-ld";
import { getDb } from "@/lib/db";
import { breadcrumbJsonLd, webPageJsonLd } from "@/lib/seo/json-ld";
import { absoluteUrl, buildPageMetadata, siteBaseUrl } from "@/lib/seo/metadata";
import { getSiteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

async function getPage(slug: string) {
  const rows = await getDb()
    .select()
    .from(page)
    .where(and(eq(page.slug, slug), eq(page.status, "published")));
  return rows[0] ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [row, site] = await Promise.all([getPage(slug), getSiteConfig()]);
  if (!row) return { title: `未找到页面 · ${site.name}` };
  return buildPageMetadata({
    site,
    title: `${row.seoTitle ?? row.title} · ${site.name}`,
    description: row.seoDescription ?? `${site.name}：${row.title}`,
    path: `/pages/${row.slug}`,
  });
}

export default async function SinglePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [row, site] = await Promise.all([getPage(slug), getSiteConfig()]);
  if (!row) notFound();
  const base = siteBaseUrl();
  const pageUrl = absoluteUrl(`/pages/${row.slug}`, base);
  const jsonLd = [
    webPageJsonLd({
      name: row.title,
      description: row.seoDescription,
      url: pageUrl,
      siteName: site.name,
      siteUrl: base,
    }),
    breadcrumbJsonLd([
      { name: "首页", url: `${base}/` },
      { name: row.title, url: pageUrl },
    ]),
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <PortalHeader />
      <JsonLd data={jsonLd} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-10 sm:px-8">
        <h1 className="font-serif-cn text-3xl font-bold sm:text-4xl">{row.title}</h1>
        <div
          className="rich-text mt-6"
          dangerouslySetInnerHTML={{ __html: renderMarkdown(row.content) }}
        />
      </main>
      <PortalFooter />
    </div>
  );
}
