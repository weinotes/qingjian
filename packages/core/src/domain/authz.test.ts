/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { can, isRole, ROLE_PERMISSIONS } from "./authz";

describe("RBAC", () => {
  it("grants super_admin every capability", () => {
    expect(can(["super_admin"], "settings.manage")).toBe(true);
    expect(can(["super_admin"], "admins.manage")).toBe(true);
  });

  it("keeps finance away from membership review and content", () => {
    expect(can(["finance"], "payments.confirm_offline")).toBe(true);
    expect(can(["finance"], "payments.refund")).toBe(true);
    expect(can(["finance"], "invoices.manage")).toBe(true);
    expect(can(["secretary"], "invoices.manage")).toBe(false);
    expect(can(["secretary"], "payments.refund")).toBe(false);
    expect(can(["finance"], "members.review")).toBe(false);
    expect(can(["finance"], "content.manage")).toBe(false);
  });

  it("keeps editor away from money and members", () => {
    expect(can(["editor"], "content.manage")).toBe(true);
    expect(can(["editor"], "orders.view")).toBe(false);
    expect(can(["editor"], "members.export")).toBe(false);
  });

  it("takes the union of multiple roles", () => {
    expect(can(["editor", "finance"], "payments.confirm_offline")).toBe(true);
    expect(can(["editor", "finance"], "content.manage")).toBe(true);
    expect(can(["editor", "finance"], "members.review")).toBe(false);
  });

  it("exposes the documented role set", () => {
    expect(Object.keys(ROLE_PERMISSIONS).sort()).toEqual([
      "editor",
      "finance",
      "secretary",
      "super_admin",
    ]);
    expect(isRole("secretary")).toBe(true);
    expect(isRole("member")).toBe(false);
  });
});
