/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { apiTokensMatch, generateApiToken, hashApiToken } from "./token";

describe("API tokens", () => {
  it("generates prefixed tokens and hashes them deterministically", () => {
    const token = generateApiToken();
    expect(token.startsWith("qj_")).toBe(true);
    expect(token.length).toBeGreaterThan(30);
    expect(hashApiToken(token)).toBe(hashApiToken(token));
    expect(hashApiToken(token)).not.toBe(hashApiToken(generateApiToken()));
  });

  it("matches only the exact token", () => {
    const token = generateApiToken();
    const hash = hashApiToken(token);
    expect(apiTokensMatch(token, hash)).toBe(true);
    expect(apiTokensMatch(`${token}x`, hash)).toBe(false);
    expect(apiTokensMatch("qj_other", hash)).toBe(false);
    expect(apiTokensMatch(token, "not-hex")).toBe(false);
  });
});
