/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { cardVerifyUrl, signCardToken, verifyCardToken } from "./card-token";

describe("member card verification tokens", () => {
  it("signs and verifies per-member tokens", () => {
    const token = signCardToken("member-1");
    expect(token).toHaveLength(32);
    expect(verifyCardToken("member-1", token)).toBe(true);
    expect(verifyCardToken("member-2", token)).toBe(false);
    expect(verifyCardToken("member-1", "tampered")).toBe(false);
    expect(verifyCardToken("", token)).toBe(false);
  });

  it("builds an absolute verification url", () => {
    const url = cardVerifyUrl("member-1", "https://example.org/");
    expect(url.startsWith("https://example.org/verify?m=member-1&t=")).toBe(true);
    const params = new URL(url).searchParams;
    expect(params.get("m")).toBe("member-1");
    expect(params.get("t")).toBe(signCardToken("member-1"));
  });
});
