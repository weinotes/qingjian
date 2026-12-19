/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { asc, inArray, activity } from "@qingjian/core";

import { authenticateApiRequest } from "@/lib/api/auth";
import { jsonResponse, parsePaging, unauthorizedResponse } from "@/lib/api/http";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!(await authenticateApiRequest(request))) return unauthorizedResponse();
  const { limit, offset } = parsePaging(request.url);
  const rows = await getDb()
    .select({
      id: activity.id,
      slug: activity.slug,
      title: activity.title,
      summary: activity.summary,
      mode: activity.mode,
      location: activity.location,
      startAt: activity.startAt,
      endAt: activity.endAt,
      registrationStartAt: activity.registrationStartAt,
      registrationEndAt: activity.registrationEndAt,
      capacity: activity.capacity,
      waitlistEnabled: activity.waitlistEnabled,
      memberOnly: activity.memberOnly,
      feeAmount: activity.feeAmount,
      status: activity.status,
    })
    .from(activity)
    .where(inArray(activity.status, ["published", "registration_closed"]))
    .orderBy(asc(activity.startAt))
    .limit(limit)
    .offset(offset);
  return jsonResponse({ data: rows, paging: { limit, offset } });
}
