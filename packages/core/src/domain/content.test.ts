/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { buildFallbackSlug, isValidSlug, slugifyAscii } from "./content";

describe("slug helpers", () => {
  it("validates ASCII slugs", () => {
    expect(isValidSlug("about")).toBe(true);
    expect(isValidSlug("2026-annual-meeting")).toBe(true);
    expect(isValidSlug("About")).toBe(false);
    expect(isValidSlug("about us")).toBe(false);
    expect(isValidSlug("-about")).toBe(false);
    expect(isValidSlug("中文")).toBe(false);
  });

  it("slugifies ASCII text", () => {
    expect(slugifyAscii("Hello World!")).toBe("hello-world");
    expect(slugifyAscii("  2026__Annual  Meeting ")).toBe("2026-annual-meeting");
    expect(slugifyAscii("café")) .toBe("cafe");
    expect(slugifyAscii("关于学会的通知")).toBe("");
  });

  it("builds fallback slugs that stay valid", () => {
    const slug = buildFallbackSlug("通知", "a1b2c3d4");
    expect(slug).toBe("item-a1b2c3");
    expect(isValidSlug(slug)).toBe(true);
    expect(isValidSlug(buildFallbackSlug("Post Title", "xyz"))).toBe(true);
  });
});
