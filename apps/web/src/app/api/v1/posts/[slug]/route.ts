/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { and, category, eq, post, renderMarkdown } from "@qingjian/core";

import { authenticateApiRequest } from "@/lib/api/auth";
import { jsonResponse, unauthorizedResponse } from "@/lib/api/http";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  if (!(await authenticateApiRequest(request))) return unauthorizedResponse();
  const { slug } = await context.params;
  const rows = await getDb()
    .select({
      post,
      categoryName: category.name,
      categorySlug: category.slug,
    })
    .from(post)
    .leftJoin(category, eq(post.categoryId, category.id))
    .where(and(eq(post.slug, slug), eq(post.status, "published"), eq(post.visibility, "public")));
  const row = rows[0];
  if (!row) return jsonResponse({ error: "not_found" }, 404);
  return jsonResponse({
    data: {
      id: row.post.id,
      slug: row.post.slug,
      title: row.post.title,
      excerpt: row.post.excerpt,
      contentMarkdown: row.post.content,
      contentHtml: renderMarkdown(row.post.content),
      isPinned: row.post.isPinned,
      publishedAt: row.post.publishedAt,
      updatedAt: row.post.updatedAt,
      category: row.categorySlug ? { name: row.categoryName, slug: row.categorySlug } : null,
    },
  });
}
