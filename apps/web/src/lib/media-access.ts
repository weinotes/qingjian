/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { can, type Capability, type Role } from "@qingjian/core";

export function canViewPrivateMedia(input: {
  userId: string | null;
  roles: readonly Role[];
  ownerIds: readonly string[];
  allowedCapabilities: readonly Capability[];
  allowMember?: boolean;
}): boolean {
  if (!input.userId) return false;
  if (input.allowMember === true) return true;
  if (input.ownerIds.includes(input.userId)) return true;
  return input.allowedCapabilities.some((capability) => can(input.roles, capability));
}
