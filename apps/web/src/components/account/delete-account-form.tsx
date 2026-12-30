/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import { useActionState } from "react";

import { deleteOwnAccountAction, type DeleteAccountState } from "@/lib/account/actions";

const initialState: DeleteAccountState = { error: null };

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";

export function DeleteAccountForm() {
  const [state, formAction, pending] = useActionState(deleteOwnAccountAction, initialState);

  return (
    <form action={formAction} className="space-y-3">
      <div>
        <label className="block text-sm font-medium text-ink/80" htmlFor="delete-account-password">
          当前密码
        </label>
        <input
          id="delete-account-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={inputClass}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-ink/80" htmlFor="delete-account-confirm">
          请输入「注销」以确认
        </label>
        <input
          id="delete-account-confirm"
          name="confirm"
          type="text"
          required
          placeholder="注销"
          className={inputClass}
        />
      </div>
      {state.error ? (
        <p className="rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-10 items-center rounded-full border border-cinnabar/40 px-5 text-sm font-semibold text-cinnabar hover:bg-cinnabar/10 disabled:opacity-60"
      >
        {pending ? "处理中…" : "永久注销账号"}
      </button>
    </form>
  );
}
