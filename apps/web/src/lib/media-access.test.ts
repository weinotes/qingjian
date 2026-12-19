/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { canViewPrivateMedia } from "./media-access";

describe("private media access", () => {
  it("allows the owner regardless of role", () => {
    expect(
      canViewPrivateMedia({
        userId: "member-1",
        roles: [],
        ownerIds: ["member-1"],
        allowedCapabilities: ["content.manage"],
      }),
    ).toBe(true);
  });

  it("allows a role with an applicable capability", () => {
    expect(
      canViewPrivateMedia({
        userId: "admin-1",
        roles: ["finance"],
        ownerIds: ["member-1"],
        allowedCapabilities: ["orders.view"],
      }),
    ).toBe(true);
  });

  it("allows an authenticated active member when member-only media is requested", () => {
    expect(
      canViewPrivateMedia({
        userId: "member-1",
        roles: [],
        ownerIds: [],
        allowedCapabilities: [],
        allowMember: true,
      }),
    ).toBe(true);
  });

  it("rejects anonymous users and unrelated accounts", () => {
    expect(
      canViewPrivateMedia({
        userId: null,
        roles: [],
        ownerIds: ["member-1"],
        allowedCapabilities: ["orders.view"],
      }),
    ).toBe(false);
    expect(
      canViewPrivateMedia({
        userId: "member-2",
        roles: [],
        ownerIds: ["member-1"],
        allowedCapabilities: ["orders.view"],
      }),
    ).toBe(false);
  });
});
