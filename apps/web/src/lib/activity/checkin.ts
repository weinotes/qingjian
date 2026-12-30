/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { createHmac, timingSafeEqual } from "node:crypto";

/** Admin roster QR codes stay valid for 7 days; refresh the page to issue a fresh link. */
export const CHECKIN_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;
export const CHECKIN_WINDOW_BEFORE_MS = 24 * 60 * 60 * 1000;
export const CHECKIN_WINDOW_AFTER_MS = 24 * 60 * 60 * 1000;

export const CHECKIN_RESULTS = [
  "done",
  "already",
  "not_registered",
  "not_confirmed",
  "login_required",
  "invalid",
  "activity_missing",
  "activity_closed",
  "outside_window",
] as const;

export type CheckinResult = (typeof CHECKIN_RESULTS)[number];

function checkinSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is required for check-in tokens");
  return secret;
}

function signature(activityId: string, expSeconds: number): string {
  return createHmac("sha256", checkinSecret())
    .update(`checkin:${activityId}:${expSeconds}`)
    .digest("base64url")
    .slice(0, 32);
}

export function signCheckinToken(
  activityId: string,
  now = Date.now(),
  ttlSeconds = CHECKIN_TOKEN_TTL_SECONDS,
): string {
  const exp = Math.floor(now / 1000) + Math.max(1, Math.floor(ttlSeconds));
  return `${exp}.${signature(activityId, exp)}`;
}

export function verifyCheckinToken(activityId: string, token: string, now = Date.now()): boolean {
  if (!activityId || !token) return false;
  const [expRaw, provided, ...rest] = token.split(".");
  if (rest.length > 0 || !expRaw || !provided) return false;
  const exp = Number(expRaw);
  if (!Number.isInteger(exp) || exp * 1000 < now) return false;
  let expectedText: string;
  try {
    expectedText = signature(activityId, exp);
  } catch {
    return false;
  }
  const expected = Buffer.from(expectedText);
  const actual = Buffer.from(provided);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function checkinUrl(activityId: string, baseUrl: string | undefined): string {
  const base = (baseUrl ?? "").replace(/\/+$/, "") || "";
  const params = new URLSearchParams({ activity: activityId, token: signCheckinToken(activityId) });
  return `${base}/checkin?${params.toString()}`;
}

export function isCheckinWindowOpen(input: {
  startAt: Date | null;
  endAt: Date | null;
  now?: Date;
}): boolean {
  const now = input.now ?? new Date();
  if (input.startAt && now.getTime() < input.startAt.getTime() - CHECKIN_WINDOW_BEFORE_MS) {
    return false;
  }
  if (input.endAt && now.getTime() > input.endAt.getTime() + CHECKIN_WINDOW_AFTER_MS) {
    return false;
  }
  return true;
}
