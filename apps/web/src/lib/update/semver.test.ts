/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { isNewerVersion } from "./semver";

describe("isNewerVersion", () => {
  it("detects newer major, minor and patch versions", () => {
    expect(isNewerVersion("0.3.0", "0.2.0")).toBe(true);
    expect(isNewerVersion("0.2.1", "0.2.0")).toBe(true);
    expect(isNewerVersion("1.0.0", "0.9.9")).toBe(true);
  });

  it("treats equal and older versions as not newer", () => {
    expect(isNewerVersion("0.2.0", "0.2.0")).toBe(false);
    expect(isNewerVersion("0.1.9", "0.2.0")).toBe(false);
    expect(isNewerVersion("v0.2.0", "0.2.0")).toBe(false);
  });

  it("handles prefixes and pre-release suffixes numerically", () => {
    expect(isNewerVersion("v0.10.0", "v0.9.0")).toBe(true);
    expect(isNewerVersion("0.3.0-beta.1", "0.2.0")).toBe(true);
    expect(isNewerVersion("0.2.0", "0.2.0-beta.1")).toBe(false);
  });
});
