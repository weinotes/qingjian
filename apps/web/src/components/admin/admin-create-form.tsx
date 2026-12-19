/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import { useActionState } from "react";

import { createAdminAccount, type AdminAccountState } from "@/lib/admin/admin-actions";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

const initialState: AdminAccountState = { error: null, created: false };

export function AdminCreateForm({ roles }: { roles: { value: string; label: string }[] }) {
  const [state, formAction, pending] = useActionState(createAdminAccount, initialState);

  return (
    <form action={formAction} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="admin-name">
            姓名
          </label>
          <input id="admin-name" name="name" required maxLength={80} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="admin-email">
            登录邮箱
          </label>
          <input
            id="admin-email"
            name="email"
            type="email"
            required
            autoComplete="off"
            className={inputClass}
            placeholder="name@example.org"
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="admin-password">
            初始密码（至少 8 位）
          </label>
          <input
            id="admin-password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="admin-role">
            角色
          </label>
          <select id="admin-role" name="role" defaultValue="secretary" className={inputClass}>
            {roles.map((role) => (
              <option key={role.value} value={role.value}>
                {role.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {state.error ? (
        <p className="rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          {state.error}
        </p>
      ) : null}
      {state.created ? (
        <p className="rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo" role="status">
          管理员账号已创建并授予角色。
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-paper transition-colors hover:bg-ink/90 disabled:opacity-60"
      >
        {pending ? "创建中…" : "创建管理员账号"}
      </button>
    </form>
  );
}
