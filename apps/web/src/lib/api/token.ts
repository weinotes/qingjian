/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export function generateApiToken(): string {
  return `qj_${randomBytes(24).toString("base64url")}`;
}

export function hashApiToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function apiTokensMatch(token: string, storedHash: string): boolean {
  const digest = Buffer.from(hashApiToken(token), "hex");
  const expected = Buffer.from(storedHash, "hex");
  return digest.length === expected.length && timingSafeEqual(digest, expected);
}
