/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { MetadataRoute } from "next";

import { and, eq } from "@qingjian/core";

import { category, page, post } from "@qingjian/core";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

function baseUrl(): string {
  return (process.env.PUBLIC_BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = baseUrl();
  const db = getDb();
  const [posts, pages, categories] = await Promise.all([
    db
      .select({ slug: post.slug, updatedAt: post.updatedAt })
      .from(post)
      .where(and(eq(post.status, "published"), eq(post.visibility, "public"))),
    db.select({ slug: page.slug, updatedAt: page.updatedAt }).from(page).where(eq(page.status, "published")),
    db
      .select({ slug: category.slug, updatedAt: category.updatedAt })
      .from(category)
      .where(eq(category.isVisible, true)),
  ]);

  return [
    { url: `${base}/`, lastModified: new Date() },
    { url: `${base}/posts`, lastModified: new Date() },
    ...posts.map((row) => ({ url: `${base}/posts/${row.slug}`, lastModified: row.updatedAt })),
    ...pages.map((row) => ({ url: `${base}/pages/${row.slug}`, lastModified: row.updatedAt })),
    ...categories.map((row) => ({ url: `${base}/categories/${row.slug}`, lastModified: row.updatedAt })),
  ];
}
