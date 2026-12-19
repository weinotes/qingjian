/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { and, category, desc, eq, post } from "@qingjian/core";

import { getDb } from "@/lib/db";
import { getSiteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function baseUrl(): string {
  return (process.env.PUBLIC_BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

export async function GET() {
  const base = baseUrl();
  const site = await getSiteConfig();
  const rows = await getDb()
    .select({
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      publishedAt: post.publishedAt,
      categoryName: category.name,
    })
    .from(post)
    .leftJoin(category, eq(post.categoryId, category.id))
    .where(and(eq(post.status, "published"), eq(post.visibility, "public")))
    .orderBy(desc(post.publishedAt))
    .limit(30);

  const items = rows
    .map((row) => {
      const link = `${base}/posts/${row.slug}`;
      const parts = [
        `<title>${escapeXml(row.title)}</title>`,
        `<link>${escapeXml(link)}</link>`,
        `<guid isPermaLink="true">${escapeXml(link)}</guid>`,
        row.publishedAt ? `<pubDate>${row.publishedAt.toUTCString()}</pubDate>` : "",
        row.categoryName ? `<category>${escapeXml(row.categoryName)}</category>` : "",
        `<description>${escapeXml(row.excerpt ?? "")}</description>`,
      ];
      return `<item>${parts.join("")}</item>`;
    })
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${escapeXml(site.name)}</title>
<link>${escapeXml(`${base}/`)}</link>
<description>${escapeXml(site.description)}</description>
<language>zh-CN</language>
<atom:link href="${escapeXml(`${base}/feed.xml`)}" rel="self" type="application/rss+xml" />
${items}
</channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=600",
    },
  });
}
