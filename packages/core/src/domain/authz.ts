/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { ROLES, type Role } from "./types";

export const CAPABILITIES = [
  "settings.manage",
  "admins.manage",
  "audit.view",
  "members.review",
  "members.edit",
  "members.export",
  "payments.confirm_offline",
  "payments.refund",
  "invoices.manage",
  "orders.view",
  "activities.manage",
  "content.manage",
  "media.manage",
  "notifications.send",
] as const;

export type Capability = (typeof CAPABILITIES)[number];

const ALL: readonly Capability[] = CAPABILITIES;

export const ROLE_PERMISSIONS: Record<Role, readonly Capability[]> = {
  super_admin: ALL,
  secretary: [
    "audit.view",
    "members.review",
    "members.edit",
    "members.export",
    "orders.view",
    "activities.manage",
    "content.manage",
    "media.manage",
    "notifications.send",
  ],
  finance: [
    "members.export",
    "payments.confirm_offline",
    "payments.refund",
    "invoices.manage",
    "orders.view",
  ],
  editor: ["content.manage", "media.manage"],
};

export function can(roles: readonly Role[], capability: Capability): boolean {
  return roles.some((role) => ROLE_PERMISSIONS[role]?.includes(capability) ?? false);
}

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}
