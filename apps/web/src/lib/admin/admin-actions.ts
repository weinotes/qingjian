/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { and, count, eq, isRole, ROLES, user, userRole } from "@qingjian/core";

import { getAuth } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export interface AdminAccountState {
  error: string | null;
  created: boolean;
}

const createAdminSchema = z.object({
  name: z.string().trim().min(1, "请填写姓名").max(80, "姓名过长"),
  email: z.string().trim().email("邮箱格式不正确").max(200, "邮箱过长"),
  password: z.string().min(8, "密码至少需要 8 位").max(200, "密码过长"),
  role: z.enum(ROLES),
});

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function createAdminAccount(
  _previous: AdminAccountState,
  formData: FormData,
): Promise<AdminAccountState> {
  const session = await requireAdmin("admins.manage");
  const parsed = createAdminSchema.safeParse({
    name: field(formData, "name"),
    email: field(formData, "email"),
    password: field(formData, "password"),
    role: field(formData, "role"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "表单填写有误。", created: false };
  }

  const data = parsed.data;
  const email = data.email.toLowerCase();
  const db = getDb();
  const existing = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  if (existing[0]) {
    return { error: "该邮箱已注册，可在下方用户列表中直接授予管理员角色。", created: false };
  }

  let userId: string;
  try {
    const auth = getAuth();
    const result = await auth.api.signUpEmail({
      body: { email, password: data.password, name: data.name },
    });
    userId = result.user.id;
  } catch (error) {
    console.error("Create admin account failed", error);
    return { error: "创建账号失败，请稍后重试。", created: false };
  }

  try {
    await db
      .insert(userRole)
      .values({ id: randomUUID(), userId, role: data.role, createdBy: session.user.id })
      .onConflictDoNothing();
    await writeAudit({
      actorId: session.user.id,
      action: "admin.create",
      targetType: "user",
      targetId: userId,
      diff: { email, role: data.role },
    });
  } catch (error) {
    console.error("Grant admin role failed", error);
    return { error: "账号已创建但授予角色失败，请在下方用户列表中补充授权。", created: false };
  }

  revalidatePath("/admin/admins");
  return { error: null, created: true };
}

export async function grantAdminRole(formData: FormData): Promise<void> {
  const session = await requireAdmin("admins.manage");
  const userId = field(formData, "userId");
  const role = field(formData, "role");
  if (!userId || !isRole(role)) redirect("/admin/admins?error=invalid");

  const db = getDb();
  const target = await db.select({ id: user.id, email: user.email }).from(user).where(eq(user.id, userId));
  if (!target[0]) redirect("/admin/admins?error=invalid");

  await db
    .insert(userRole)
    .values({ id: randomUUID(), userId, role, createdBy: session.user.id })
    .onConflictDoNothing();
  await writeAudit({
    actorId: session.user.id,
    action: "admin.role.grant",
    targetType: "user",
    targetId: userId,
    diff: { email: target[0].email, role },
  });

  revalidatePath("/admin/admins");
  redirect("/admin/admins?ok=granted");
}

export async function revokeUserSessionsAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("admins.manage");
  const userId = field(formData, "userId");
  if (!userId) redirect("/admin/admins?error=invalid");

  const db = getDb();
  const target = await db
    .select({ id: user.id, email: user.email })
    .from(user)
    .where(eq(user.id, userId));
  if (!target[0]) redirect("/admin/admins?error=invalid");

  const context = await getAuth().$context;
  await context.internalAdapter.deleteUserSessions(userId);

  await writeAudit({
    actorId: session.user.id,
    action: "admin.sessions_revoke",
    targetType: "user",
    targetId: userId,
    diff: { email: target[0].email },
  });

  revalidatePath("/admin/admins");
  redirect("/admin/admins?ok=sessions_revoked");
}

export async function revokeAdminRole(formData: FormData): Promise<void> {
  const session = await requireAdmin("admins.manage");
  const userId = field(formData, "userId");
  const role = field(formData, "role");
  if (!userId || !isRole(role)) redirect("/admin/admins?error=invalid");
  if (userId === session.user.id) redirect("/admin/admins?error=self");

  const db = getDb();
  if (role === "super_admin") {
    const rows = await db
      .select({ value: count() })
      .from(userRole)
      .where(eq(userRole.role, "super_admin"));
    if ((rows[0]?.value ?? 0) <= 1) redirect("/admin/admins?error=last_super");
  }

  const target = await db.select({ id: user.id, email: user.email }).from(user).where(eq(user.id, userId));
  await db
    .delete(userRole)
    .where(and(eq(userRole.userId, userId), eq(userRole.role, role)));
  await writeAudit({
    actorId: session.user.id,
    action: "admin.role.revoke",
    targetType: "user",
    targetId: userId,
    diff: { email: target[0]?.email ?? null, role },
  });

  revalidatePath("/admin/admins");
  redirect("/admin/admins?ok=revoked");
}
