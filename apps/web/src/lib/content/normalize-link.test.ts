/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { normalizeBannerLink } from "./normalize-link";

describe("normalizeBannerLink", () => {
  it("accepts empty, internal paths and http(s) urls", () => {
    expect(normalizeBannerLink("")).toEqual({ ok: true, value: null });
    expect(normalizeBannerLink(" /posts/annual ")).toEqual({ ok: true, value: "/posts/annual" });
    expect(normalizeBannerLink("https://example.org/news")).toEqual({
      ok: true,
      value: "https://example.org/news",
    });
  });

  it("rejects protocol-relative, javascript and relative paths", () => {
    expect(normalizeBannerLink("//evil.example").ok).toBe(false);
    expect(normalizeBannerLink("javascript:alert(1)").ok).toBe(false);
    expect(normalizeBannerLink("posts/demo").ok).toBe(false);
    expect(normalizeBannerLink("/" + "a".repeat(600)).ok).toBe(false);
  });
});
