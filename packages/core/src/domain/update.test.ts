/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { isNewerVersion, isPatchUpgrade, isUpdatePolicy } from "./update";

describe("update version helpers", () => {
  it("compares major, minor and patch numerically", () => {
    expect(isNewerVersion("0.3.0", "0.2.0")).toBe(true);
    expect(isNewerVersion("v0.10.0", "v0.9.0")).toBe(true);
    expect(isNewerVersion("0.2.0", "0.2.0")).toBe(false);
    expect(isNewerVersion("0.1.9", "0.2.0")).toBe(false);
    expect(isNewerVersion("0.3.0-beta.1", "0.2.0")).toBe(true);
  });

  it("detects patch upgrades on the same major.minor line", () => {
    expect(isPatchUpgrade("0.2.5", "0.2.0")).toBe(true);
    expect(isPatchUpgrade("v0.2.1", "0.2.0")).toBe(true);
    expect(isPatchUpgrade("0.2.0", "0.2.0")).toBe(false);
    expect(isPatchUpgrade("0.3.0", "0.2.0")).toBe(false);
    expect(isPatchUpgrade("1.2.1", "0.2.0")).toBe(false);
  });

  it("recognizes supported update policies", () => {
    expect(isUpdatePolicy("off")).toBe(true);
    expect(isUpdatePolicy("manual")).toBe(true);
    expect(isUpdatePolicy("patch")).toBe(true);
    expect(isUpdatePolicy("auto")).toBe(false);
    expect(isUpdatePolicy(undefined)).toBe(false);
  });
});
