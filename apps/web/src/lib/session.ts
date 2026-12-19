/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { can, eq, userRole, type Capability, type Role } from "@qingjian/core";

import { getAuth } from "./auth";
import { getDb } from "./db";

export interface AdminSession {
  user: {
    id: string;
    name: string;
    email: string;
    image: string | null;
  };
  roles: Role[];
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

export async function getSessionUser() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  return session?.user ?? null;
}

export async function requireUser(nextPath = "/member"): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return { id: user.id, name: user.name, email: user.email, image: user.image ?? null };
}

export async function getRolesForUser(userId: string): Promise<Role[]> {
  const rows = await getDb()
    .select({ role: userRole.role })
    .from(userRole)
    .where(eq(userRole.userId, userId));
  return rows.map((row) => row.role);
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const user = await getSessionUser();
  if (!user) return null;
  const roles = await getRolesForUser(user.id);
  if (roles.length === 0) return null;
  return {
    user: { id: user.id, name: user.name, email: user.email, image: user.image ?? null },
    roles,
  };
}

export async function requireAdmin(capability?: Capability): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) {
    redirect("/login?next=%2Fadmin");
  }
  if (capability && !can(session.roles, capability)) {
    redirect("/admin?denied=1");
  }
  return session;
}
