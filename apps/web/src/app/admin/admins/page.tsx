/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import { asc, eq, user, userRole, type Role } from "@qingjian/core";

import { AdminCreateForm } from "@/components/admin/admin-create-form";
import {
  grantAdminRole,
  revokeAdminRole,
  revokeUserSessionsAction,
} from "@/lib/admin/admin-actions";
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/lib/admin/roles";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "管理员与角色 · 青简管理后台" };

const errorMessages: Record<string, string> = {
  self: "不能移除自己的管理员角色，请让其他系统管理员操作。",
  last_super: "系统至少需要保留一位系统管理员。",
  invalid: "请求参数无效，请重试。",
};

export default async function AdminAccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const session = await requireAdmin("admins.manage");
  const { error, ok } = await searchParams;
  const db = getDb();

  const [roleRows, allUsers] = await Promise.all([
    db
      .select({
        userId: user.id,
        name: user.name,
        email: user.email,
        role: userRole.role,
      })
      .from(userRole)
      .innerJoin(user, eq(userRole.userId, user.id))
      .orderBy(asc(user.createdAt), asc(userRole.role)),
    db
      .select({ id: user.id, name: user.name, email: user.email })
      .from(user)
      .orderBy(asc(user.createdAt))
      .limit(500),
  ]);

  const admins = new Map<string, { id: string; name: string; email: string; roles: Role[] }>();
  for (const row of roleRows) {
    const existing = admins.get(row.userId);
    if (existing) {
      existing.roles.push(row.role);
    } else {
      admins.set(row.userId, {
        id: row.userId,
        name: row.name,
        email: row.email,
        roles: [row.role],
      });
    }
  }

  const roleOptions = (Object.keys(ROLE_LABELS) as Role[]).map((role) => ({
    value: role,
    label: ROLE_LABELS[role],
  }));

  return (
    <div className="max-w-4xl">
      <div>
        <h1 className="font-serif-cn text-2xl font-bold">管理员与角色</h1>
        <p className="mt-1 text-sm text-ink/60">
          管理后台账号与角色授权。会员与管理员共用同一账号体系，普通注册用户也可在此授予后台角色。
        </p>
      </div>

      {error ? (
        <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          {errorMessages[error] ?? "操作失败，请重试。"}
        </p>
      ) : null}
      {ok ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo" role="status">
          {ok === "granted"
            ? "角色已授予。"
            : ok === "sessions_revoked"
              ? "已强制该账号登出全部会话。"
              : "角色已移除。"}
        </p>
      ) : null}

      <section className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-5 sm:p-6">
        <h2 className="font-serif-cn text-lg font-bold">当前管理员</h2>
        <p className="mt-1 text-sm text-ink/60">共 {admins.size} 个后台账号。</p>
        <ul className="mt-4 space-y-3">
          {[...admins.values()].map((admin) => (
            <li
              key={admin.id}
              className="flex flex-col gap-3 rounded-2xl border border-ink/10 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="font-serif-cn text-lg font-bold">
                  {admin.name}
                  {admin.id === session.user.id ? (
                    <span className="ml-2 rounded-full bg-bamboo/10 px-2 py-0.5 text-xs font-medium text-bamboo">
                      当前登录
                    </span>
                  ) : null}
                </p>
                <p className="mt-0.5 text-xs text-ink/55">{admin.email}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {admin.roles.map((role) => (
                    <span
                      key={role}
                      className="inline-flex items-center gap-1.5 rounded-full bg-ink/5 px-2.5 py-1 text-xs text-ink/75"
                      title={ROLE_DESCRIPTIONS[role]}
                    >
                      {ROLE_LABELS[role]}
                      <form action={revokeAdminRole} className="inline">
                        <input type="hidden" name="userId" value={admin.id} />
                        <input type="hidden" name="role" value={role} />
                        <button
                          type="submit"
                          aria-label={`移除 ${admin.name} 的 ${ROLE_LABELS[role]} 角色`}
                          className="rounded-full px-1 text-ink/40 transition-colors hover:bg-cinnabar/10 hover:text-cinnabar"
                        >
                          ×
                        </button>
                      </form>
                    </span>
                  ))}
                </div>
                <form action={revokeUserSessionsAction} className="mt-2">
                  <input type="hidden" name="userId" value={admin.id} />
                  <button
                    type="submit"
                    className="rounded-full border border-ink/15 px-2.5 py-1 text-xs font-medium text-ink/70 hover:bg-ink/5"
                  >
                    强制登出全部会话
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-5 sm:p-6">
        <h2 className="font-serif-cn text-lg font-bold">新增管理员账号</h2>
        <p className="mt-1 text-sm text-ink/60">
          创建一个新的后台登录账号并分配角色。若邮箱已注册为会员，请在下方直接授予角色。
        </p>
        <div className="mt-4">
          <AdminCreateForm roles={roleOptions} />
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-5 sm:p-6">
        <h2 className="font-serif-cn text-lg font-bold">为已有账号授予角色</h2>
        <p className="mt-1 text-sm text-ink/60">可将会员账号提升为秘书处、财务或内容编辑等后台角色。</p>
        <form action={grantAdminRole} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label className="block text-sm font-medium text-ink/80" htmlFor="grant-user">
              选择账号
            </label>
            <select
              id="grant-user"
              name="userId"
              required
              defaultValue=""
              className="mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none focus:border-bamboo focus:ring-2 focus:ring-bamboo/20"
            >
              <option value="" disabled>
                请选择用户
              </option>
              {allUsers.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}（{item.email}）
                </option>
              ))}
            </select>
          </div>
          <div className="sm:w-44">
            <label className="block text-sm font-medium text-ink/80" htmlFor="grant-role">
              角色
            </label>
            <select
              id="grant-role"
              name="role"
              defaultValue="secretary"
              className="mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none focus:border-bamboo focus:ring-2 focus:ring-bamboo/20"
            >
              {roleOptions.map((role) => (
                <option key={role.value} value={role.value}>
                  {role.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-paper transition-colors hover:bg-ink/90"
          >
            授予角色
          </button>
        </form>
      </section>

      <section className="mt-6 rounded-2xl border border-ink/10 bg-paper/50 p-5 text-xs leading-relaxed text-ink/65">
        <p className="font-medium text-ink/80">角色权限说明</p>
        <ul className="mt-2 space-y-1">
          {(Object.keys(ROLE_DESCRIPTIONS) as Role[]).map((role) => (
            <li key={role}>
              <span className="font-medium text-ink/80">{ROLE_LABELS[role]}：</span>
              {ROLE_DESCRIPTIONS[role]}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
