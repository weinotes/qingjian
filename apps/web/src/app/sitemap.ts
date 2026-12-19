/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { MetadataRoute } from "next";

import {
  activity,
  and,
  callForPapers,
  category,
  election,
  eq,
  inArray,
  ne,
  page,
  post,
} from "@qingjian/core";
import { getDb } from "@/lib/db";
import { getDirectorySettings } from "@/lib/site";

export const dynamic = "force-dynamic";

function baseUrl(): string {
  return (process.env.PUBLIC_BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = baseUrl();
  const db = getDb();
  const [posts, pages, categories, activities, papers, elections, directory] = await Promise.all([
    db
      .select({ slug: post.slug, updatedAt: post.updatedAt })
      .from(post)
      .where(and(eq(post.status, "published"), eq(post.visibility, "public"))),
    db.select({ slug: page.slug, updatedAt: page.updatedAt }).from(page).where(eq(page.status, "published")),
    db
      .select({ slug: category.slug, updatedAt: category.updatedAt })
      .from(category)
      .where(eq(category.isVisible, true)),
    db
      .select({ slug: activity.slug, updatedAt: activity.updatedAt })
      .from(activity)
      .where(inArray(activity.status, ["published", "registration_closed", "finished"])),
    db
      .select({ slug: callForPapers.slug, updatedAt: callForPapers.updatedAt })
      .from(callForPapers)
      .where(ne(callForPapers.status, "draft")),
    db
      .select({ slug: election.slug, updatedAt: election.updatedAt })
      .from(election)
      .where(inArray(election.status, ["voting", "closed"])),
    getDirectorySettings(),
  ]);

  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now },
    { url: `${base}/posts`, lastModified: now },
    { url: `${base}/activities`, lastModified: now },
    { url: `${base}/papers`, lastModified: now },
    { url: `${base}/elections`, lastModified: now },
    ...(directory.enabled ? [{ url: `${base}/members`, lastModified: now }] : []),
    ...posts.map((row) => ({ url: `${base}/posts/${row.slug}`, lastModified: row.updatedAt })),
    ...pages.map((row) => ({ url: `${base}/pages/${row.slug}`, lastModified: row.updatedAt })),
    ...categories.map((row) => ({ url: `${base}/categories/${row.slug}`, lastModified: row.updatedAt })),
    ...activities.map((row) => ({ url: `${base}/activities/${row.slug}`, lastModified: row.updatedAt })),
    ...papers.map((row) => ({ url: `${base}/papers/${row.slug}`, lastModified: row.updatedAt })),
    ...elections.map((row) => ({ url: `${base}/elections/${row.slug}`, lastModified: row.updatedAt })),
  ];
  return entries;
}
