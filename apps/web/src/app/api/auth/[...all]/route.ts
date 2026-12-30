/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { getAuthWithOAuth } from "@/lib/auth";

export async function GET(request: Request) {
  return (await getAuthWithOAuth()).handler(request);
}

export async function POST(request: Request) {
  return (await getAuthWithOAuth()).handler(request);
}
