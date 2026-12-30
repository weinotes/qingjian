/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import { useActionState } from "react";

import {
  requestPasswordResetAction,
  type PasswordResetRequestState,
} from "@/lib/auth-actions";

const initialState: PasswordResetRequestState = { error: null, sent: false };

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";

export default function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(requestPasswordResetAction, initialState);

  if (state.sent) {
    return (
      <p
        className="mt-6 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo"
        role="status"
      >
        如果该邮箱已注册，重置邮件将在几分钟内送达。请查收邮件并按链接提示操作；如未收到，请检查垃圾邮件或稍后重试。
      </p>
    );
  }

  return (
    <form className="mt-6 space-y-4" action={formAction}>
      <div>
        <label className="block text-sm font-medium text-ink/80" htmlFor="email">
          注册邮箱
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className={inputClass}
          placeholder="name@example.org"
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
        className="inline-flex h-11 w-full items-center justify-center rounded-full bg-ink text-sm font-semibold text-paper transition-colors hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "发送中…" : "发送重置邮件"}
      </button>
    </form>
  );
}
