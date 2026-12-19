/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { asc, callForPapers, desc, inArray } from "@qingjian/core";

import { authenticateApiRequest } from "@/lib/api/auth";
import { jsonResponse, parsePaging, unauthorizedResponse } from "@/lib/api/http";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!(await authenticateApiRequest(request))) return unauthorizedResponse();
  const { limit, offset } = parsePaging(request.url);
  const rows = await getDb()
    .select({
      id: callForPapers.id,
      slug: callForPapers.slug,
      title: callForPapers.title,
      summary: callForPapers.summary,
      opensAt: callForPapers.opensAt,
      closesAt: callForPapers.closesAt,
      status: callForPapers.status,
    })
    .from(callForPapers)
    .where(inArray(callForPapers.status, ["open", "closed"]))
    .orderBy(asc(callForPapers.status), desc(callForPapers.closesAt))
    .limit(limit)
    .offset(offset);
  return jsonResponse({ data: rows, paging: { limit, offset } });
}
