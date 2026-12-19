/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { createHmac, timingSafeEqual } from "node:crypto";

function checkinSecret(): string {
  return process.env.BETTER_AUTH_SECRET ?? "qingjian-dev-insecure-secret";
}

export function signCheckinToken(activityId: string): string {
  return createHmac("sha256", checkinSecret())
    .update(`checkin:${activityId}`)
    .digest("base64url")
    .slice(0, 32);
}

export function verifyCheckinToken(activityId: string, token: string): boolean {
  const expected = Buffer.from(signCheckinToken(activityId));
  const actual = Buffer.from(token);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function checkinUrl(activityId: string, baseUrl: string | undefined): string {
  const base = (baseUrl ?? "").replace(/\/+$/, "") || "";
  const params = new URLSearchParams({ activity: activityId, token: signCheckinToken(activityId) });
  return `${base}/checkin?${params.toString()}`;
}
