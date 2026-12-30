/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import type { ReactNode } from "react";

import { CAPABILITIES, can, type Role } from "@qingjian/core";

import { AdminShell } from "@/components/admin/nav";
import { requireAdmin } from "@/lib/session";

const ROLE_LABELS: Record<Role, string> = {
  super_admin: "系统管理员",
  secretary: "秘书处",
  finance: "财务",
  editor: "内容编辑",
};

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await requireAdmin();
  const roleText = session.roles.map((role) => ROLE_LABELS[role]).join(" / ");
  const allowedCapabilities = CAPABILITIES.filter((capability) => can(session.roles, capability));

  return (
    <AdminShell
      allowedCapabilities={allowedCapabilities}
      userName={session.user.name}
      roleText={roleText}
    >
      {children}
    </AdminShell>
  );
}
