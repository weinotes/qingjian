/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { getThemePreset, isThemePresetId, normalizeCustomCss, THEME_PRESETS } from "./theme";

describe("theme presets", () => {
  it("falls back to the first preset for unknown ids", () => {
    expect(getThemePreset("missing").id).toBe(THEME_PRESETS[0]?.id);
    expect(getThemePreset(null).id).toBe("classic");
    expect(isThemePresetId("warm")).toBe(true);
    expect(isThemePresetId("neon")).toBe(false);
  });

  it("neutralises closing style tags, strips @import and clamps length", () => {
    const css = normalizeCustomCss("body { color: red; } </style><script>alert(1)</script>");
    expect(css).not.toContain("</style>");
    expect(css).toContain("<\\/style>");
    expect(
      normalizeCustomCss('@import url("https://evil.example/x.css");\n@IMPORT "y.css";\nbody{}'),
    ).toBe("body{}");
    expect(normalizeCustomCss("a".repeat(6000)).length).toBe(5000);
    expect(normalizeCustomCss(undefined)).toBe("");
  });
});
