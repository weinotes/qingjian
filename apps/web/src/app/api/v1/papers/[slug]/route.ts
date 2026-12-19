/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { callForPapers, eq, renderMarkdown } from "@qingjian/core";

import { authenticateApiRequest } from "@/lib/api/auth";
import { jsonResponse, unauthorizedResponse } from "@/lib/api/http";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  if (!(await authenticateApiRequest(request))) return unauthorizedResponse();
  const { slug } = await context.params;
  const rows = await getDb().select().from(callForPapers).where(eq(callForPapers.slug, slug));
  const call = rows[0];
  if (!call || call.status === "draft") return jsonResponse({ error: "not_found" }, 404);
  return jsonResponse({
    data: {
      id: call.id,
      slug: call.slug,
      title: call.title,
      summary: call.summary,
      contentHtml: renderMarkdown(call.content),
      opensAt: call.opensAt,
      closesAt: call.closesAt,
      status: call.status,
    },
  });
}
