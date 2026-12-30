/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { buildLoginRequest, safeNextPath } from "./auth-login";

describe("buildLoginRequest", () => {
  it("uses the username endpoint for non-email identifiers", () => {
    expect(buildLoginRequest(" admin ", "admin888")).toEqual({
      endpoint: "/api/auth/sign-in/username",
      body: { username: "admin", password: "admin888" },
    });
  });

  it("keeps email login compatible", () => {
    expect(buildLoginRequest(" admin@example.org ", "secret")).toEqual({
      endpoint: "/api/auth/sign-in/email",
      body: { email: "admin@example.org", password: "secret" },
    });
  });

  it("accepts only same-origin next paths", () => {
    expect(safeNextPath("/admin/orders")).toBe("/admin/orders");
    expect(safeNextPath("//evil.example")).toBeNull();
    expect(safeNextPath("/\\evil.example")).toBeNull();
    expect(safeNextPath("https://evil.example")).toBeNull();
    expect(safeNextPath("/member\r\nLocation: https://evil.example")).toBeNull();
  });
});
