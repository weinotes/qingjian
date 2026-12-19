/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { createHmac, timingSafeEqual } from "node:crypto";

function cardSecret(): string {
  return process.env.BETTER_AUTH_SECRET ?? "qingjian-dev-insecure-secret";
}

function signature(memberId: string): string {
  return createHmac("sha256", cardSecret())
    .update(`card:${memberId}`)
    .digest("base64url")
    .slice(0, 32);
}

export function signCardToken(memberId: string): string {
  return signature(memberId);
}

export function verifyCardToken(memberId: string, token: string): boolean {
  if (!memberId || !token) return false;
  const expected = Buffer.from(signature(memberId));
  const actual = Buffer.from(token);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function cardVerifyUrl(memberId: string, baseUrl: string | undefined): string {
  const base = (baseUrl ?? "").replace(/\/+$/, "") || "";
  const params = new URLSearchParams({ m: memberId, t: signCardToken(memberId) });
  return `${base}/verify?${params.toString()}`;
}
