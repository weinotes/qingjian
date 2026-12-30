/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import { useActionState } from "react";

import {
  clearOauthSettingsAction,
  saveOauthSettingsAction,
  type OauthSettingsState,
} from "@/lib/admin/oauth-settings-actions";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

const initialState: OauthSettingsState = { error: null, saved: false };

export function OauthProviderForm({
  provider,
  callbackUrl,
  hint,
}: {
  provider: {
    id: string;
    label: string;
    enabled: boolean;
    appId: string;
    hasAppSecret: boolean;
  };
  callbackUrl: string;
  hint: string;
}) {
  const [state, formAction, pending] = useActionState(saveOauthSettingsAction, initialState);

  return (
    <section className="rounded-2xl border border-ink/10 bg-white/60 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-cn text-lg font-bold">{provider.label}</h2>
          <p className="mt-1 text-sm text-ink/60">{hint}</p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-medium ${
            provider.enabled ? "bg-bamboo/15 text-bamboo" : "bg-ink/10 text-ink/55"
          }`}
        >
          {provider.enabled ? "已启用" : "未启用"}
        </span>
      </div>

      <div className="mt-4 rounded-xl bg-paper/70 px-4 py-2.5 text-xs leading-relaxed text-ink/65">
        <p>
          <span className="font-medium text-ink/80">授权回调地址：</span>
          <code className="break-all font-mono text-[11px] text-ink/75">{callbackUrl}</code>
        </p>
        <p className="mt-1">请在开放平台控制台填写与该地址完全一致的授权回调地址。</p>
      </div>

      <form action={formAction} className="mt-4 space-y-4">
        <input type="hidden" name="providerId" value={provider.id} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor={`oauth-${provider.id}-appid`}>
              AppID
            </label>
            <input
              id={`oauth-${provider.id}-appid`}
              name="appId"
              maxLength={200}
              defaultValue={provider.appId}
              placeholder={provider.id === "qq" ? "QQ 互联应用 AppID" : "微信开放平台网站应用 AppID"}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor={`oauth-${provider.id}-secret`}>
              AppSecret / AppKey
            </label>
            <input
              id={`oauth-${provider.id}-secret`}
              name="appSecret"
              type="password"
              maxLength={200}
              autoComplete="new-password"
              placeholder={provider.hasAppSecret ? "已保存，留空则保持不变" : "请输入密钥"}
              className={inputClass}
            />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-ink/80">
          <input
            type="checkbox"
            name="enabled"
            defaultChecked={provider.enabled}
            className="h-4 w-4 rounded border-ink/25 accent-bamboo"
          />
          启用该登录渠道（启用后登录页会展示入口）
        </label>

        {state.error ? (
          <p className="rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
            {state.error}
          </p>
        ) : null}
        {state.saved ? (
          <p className="rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo" role="status">
            配置已保存。
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90 disabled:opacity-60"
          >
            {pending ? "保存中…" : "保存设置"}
          </button>
        </div>
      </form>

      {provider.appId || provider.hasAppSecret ? (
        <form action={clearOauthSettingsAction} className="mt-3">
          <input type="hidden" name="providerId" value={provider.id} />
          <button
            type="submit"
            className="inline-flex h-9 items-center rounded-full border border-cinnabar/30 px-4 text-xs font-medium text-cinnabar hover:bg-cinnabar/10"
          >
            清除该渠道配置
          </button>
        </form>
      ) : null}
    </section>
  );
}
