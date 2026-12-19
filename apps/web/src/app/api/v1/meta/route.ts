/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { authenticateApiRequest } from "@/lib/api/auth";
import { jsonResponse, unauthorizedResponse } from "@/lib/api/http";
import { getSiteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!(await authenticateApiRequest(request))) return unauthorizedResponse();
  const site = await getSiteConfig();
  return jsonResponse({
    data: {
      name: site.name,
      englishName: site.englishName,
      slogan: site.slogan,
      description: site.description,
      type: site.type,
    },
  });
}
