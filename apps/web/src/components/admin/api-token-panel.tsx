/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import { useActionState } from "react";

import {
  revokeApiTokenAction,
  rotateApiTokenAction,
  type ApiTokenActionState,
} from "@/lib/admin/api-actions";

const initialState: ApiTokenActionState = { error: null, token: null };

export function ApiTokenPanel({
  prefix,
  createdAt,
  revoked,
}: {
  prefix: string | null;
  createdAt: string | null;
  revoked: boolean;
}) {
  const [state, formAction, pending] = useActionState(rotateApiTokenAction, initialState);

  return (
    <div className="mt-4 space-y-3">
      <p className="text-sm text-ink/70">
        当前状态：
        {prefix ? (
          <>
            已生成令牌 <code className="rounded bg-ink/5 px-1.5 py-0.5 text-xs">{prefix}…</code>
            {createdAt ? `（生成于 ${new Date(createdAt).toLocaleString("zh-CN")}）` : ""}
            {revoked ? "，已停用" : ""}
          </>
        ) : (
          "尚未生成 API 令牌"
        )}
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <form action={formAction}>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90 disabled:opacity-60"
          >
            {pending ? "生成中…" : prefix ? "重置令牌" : "生成 API 令牌"}
          </button>
        </form>
        {prefix && !revoked ? (
          <form action={revokeApiTokenAction}>
            <button
              type="submit"
              className="inline-flex h-10 items-center rounded-full border border-cinnabar/30 px-5 text-sm font-medium text-cinnabar hover:bg-cinnabar/10"
            >
              停用令牌
            </button>
          </form>
        ) : null}
      </div>

      {state.error ? (
        <p className="rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          {state.error}
        </p>
      ) : null}
      {state.token ? (
        <div className="rounded-xl bg-bamboo/10 px-4 py-3 text-sm text-bamboo" role="status">
          <p className="font-medium">新令牌仅显示这一次，请立即复制保存：</p>
          <code className="mt-2 block break-all rounded-lg bg-white/70 px-3 py-2 text-xs text-ink">
            {state.token}
          </code>
          <p className="mt-2 text-xs text-ink/60">
            请求时放在请求头：<code className="rounded bg-white/70 px-1">Authorization: Bearer &lt;令牌&gt;</code>
          </p>
        </div>
      ) : null}
    </div>
  );
}
