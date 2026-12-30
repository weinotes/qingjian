/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { getDb } from "@/lib/db";
import { buildLlmsTxt } from "@/lib/seo/llms";
import { siteBaseUrl } from "@/lib/seo/metadata";
import { getSiteConfig } from "@/lib/site";
import {
  activity,
  and,
  asc,
  callForPapers,
  category,
  desc,
  eq,
  inArray,
  memberWork,
  ne,
  page,
  post,
} from "@qingjian/core";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  const [site, categories, pages, posts, activities, papers, works] = await Promise.all([
    getSiteConfig(),
    db
      .select({ name: category.name, slug: category.slug, description: category.description })
      .from(category)
      .where(eq(category.isVisible, true))
      .orderBy(asc(category.sortOrder), asc(category.name)),
    db
      .select({ title: page.title, slug: page.slug })
      .from(page)
      .where(eq(page.status, "published"))
      .orderBy(desc(page.updatedAt)),
    db
      .select({ title: post.title, slug: post.slug, excerpt: post.excerpt })
      .from(post)
      .where(and(eq(post.status, "published"), eq(post.visibility, "public")))
      .orderBy(desc(post.isPinned), desc(post.publishedAt))
      .limit(30),
    db
      .select({
        title: activity.title,
        slug: activity.slug,
        summary: activity.summary,
        startAt: activity.startAt,
      })
      .from(activity)
      .where(inArray(activity.status, ["published", "registration_closed", "finished"]))
      .orderBy(asc(activity.startAt))
      .limit(30),
    db
      .select({ title: callForPapers.title, slug: callForPapers.slug, summary: callForPapers.summary })
      .from(callForPapers)
      .where(ne(callForPapers.status, "draft"))
      .orderBy(desc(callForPapers.closesAt))
      .limit(30),
    db
      .select({
        id: memberWork.id,
        title: memberWork.title,
        workType: memberWork.workType,
        authorName: memberWork.authorName,
      })
      .from(memberWork)
      .where(eq(memberWork.status, "published"))
      .orderBy(desc(memberWork.publishedAt))
      .limit(30),
  ]);

  const text = buildLlmsTxt({
    site: {
      name: site.name,
      englishName: site.englishName,
      slogan: site.slogan,
      description: site.description,
      email: site.email,
      phone: site.phone,
      address: site.address,
      icp: site.icp,
    },
    baseUrl: siteBaseUrl(),
    categories,
    pages,
    posts,
    activities,
    papers,
    works,
  });

  return new Response(text, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=600",
    },
  });
}
