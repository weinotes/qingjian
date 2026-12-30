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
  desc,
  election,
  eq,
  inArray,
  member,
  memberWork,
  ne,
  page,
  post,
} from "@qingjian/core";
import { getDb } from "@/lib/db";
import { siteBaseUrl } from "@/lib/seo/metadata";
import { getDirectorySettings } from "@/lib/site";

export const dynamic = "force-dynamic";

function latestDate(dates: readonly (Date | null | undefined)[]): Date | undefined {
  let latest: Date | undefined;
  for (const date of dates) {
    if (date && (!latest || date.getTime() > latest.getTime())) latest = date;
  }
  return latest;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteBaseUrl();
  const db = getDb();
  const [posts, pages, categories, activities, papers, elections, directory, latestMember, works] =
    await Promise.all([
      db
        .select({ slug: post.slug, updatedAt: post.updatedAt })
        .from(post)
        .where(and(eq(post.status, "published"), eq(post.visibility, "public"))),
      db
        .select({ slug: page.slug, updatedAt: page.updatedAt })
        .from(page)
        .where(eq(page.status, "published")),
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
      db.select({ updatedAt: member.updatedAt }).from(member).orderBy(desc(member.updatedAt)).limit(1),
      db
        .select({ id: memberWork.id, updatedAt: memberWork.updatedAt })
        .from(memberWork)
        .where(eq(memberWork.status, "published")),
    ]);

  const latestOfAll = latestDate([
    ...posts.map((row) => row.updatedAt),
    ...pages.map((row) => row.updatedAt),
    ...categories.map((row) => row.updatedAt),
    ...activities.map((row) => row.updatedAt),
    ...papers.map((row) => row.updatedAt),
    ...elections.map((row) => row.updatedAt),
    ...works.map((row) => row.updatedAt),
  ]);

  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: latestOfAll },
    { url: `${base}/posts`, lastModified: latestDate(posts.map((row) => row.updatedAt)) },
    {
      url: `${base}/activities`,
      lastModified: latestDate(activities.map((row) => row.updatedAt)),
    },
    { url: `${base}/papers`, lastModified: latestDate(papers.map((row) => row.updatedAt)) },
    { url: `${base}/elections`, lastModified: latestDate(elections.map((row) => row.updatedAt)) },
    { url: `${base}/works`, lastModified: latestDate(works.map((row) => row.updatedAt)) },
    ...(directory.enabled
      ? [
          {
            url: `${base}/members`,
            lastModified: latestMember[0]?.updatedAt ?? latestOfAll,
          },
        ]
      : []),
    ...posts.map((row) => ({ url: `${base}/posts/${row.slug}`, lastModified: row.updatedAt })),
    ...pages.map((row) => ({ url: `${base}/pages/${row.slug}`, lastModified: row.updatedAt })),
    ...categories.map((row) => ({
      url: `${base}/categories/${row.slug}`,
      lastModified: row.updatedAt,
    })),
    ...activities.map((row) => ({
      url: `${base}/activities/${row.slug}`,
      lastModified: row.updatedAt,
    })),
    ...papers.map((row) => ({ url: `${base}/papers/${row.slug}`, lastModified: row.updatedAt })),
    ...elections.map((row) => ({
      url: `${base}/elections/${row.slug}`,
      lastModified: row.updatedAt,
    })),
    ...works.map((row) => ({ url: `${base}/works/${row.id}`, lastModified: row.updatedAt })),
  ];
  return entries;
}
