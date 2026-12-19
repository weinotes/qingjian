/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { and, category, desc, eq, post } from "@qingjian/core";

import { authenticateApiRequest } from "@/lib/api/auth";
import { jsonResponse, parsePaging, unauthorizedResponse } from "@/lib/api/http";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!(await authenticateApiRequest(request))) return unauthorizedResponse();
  const { limit, offset } = parsePaging(request.url);
  const rows = await getDb()
    .select({
      id: post.id,
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt,
      isPinned: post.isPinned,
      publishedAt: post.publishedAt,
      updatedAt: post.updatedAt,
      categoryName: category.name,
      categorySlug: category.slug,
    })
    .from(post)
    .leftJoin(category, eq(post.categoryId, category.id))
    .where(and(eq(post.status, "published"), eq(post.visibility, "public")))
    .orderBy(desc(post.isPinned), desc(post.publishedAt))
    .limit(limit)
    .offset(offset);
  return jsonResponse({
    data: rows.map((row) => ({
      ...row,
      category: row.categorySlug ? { name: row.categoryName, slug: row.categorySlug } : null,
      categoryName: undefined,
      categorySlug: undefined,
    })),
    paging: { limit, offset },
  });
}
