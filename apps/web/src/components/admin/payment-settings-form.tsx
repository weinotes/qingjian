/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";

import {
  clearAlipaySettingsAction,
  clearWechatPaySettingsAction,
  saveAlipaySettingsAction,
  saveWechatPaySettingsAction,
  type PaymentSettingsFormState,
} from "@/lib/admin/payment-settings-actions";
import type { AlipayAdminState, WechatPayAdminState } from "@/lib/payments/settings";

const initialState: PaymentSettingsFormState = { error: null, saved: false };

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const textareaClass =
  "mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 font-mono text-xs outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";
const hintClass = "mt-1 text-xs text-ink/50";

function sourceBadge(
  source: "database" | "environment" | "none",
  enabled: boolean,
): { text: string; className: string } {
  if (source === "database") {
    return enabled
      ? { text: "后台配置 · 已启用", className: "bg-bamboo/15 text-bamboo" }
      : { text: "后台配置 · 未启用", className: "bg-ink/10 text-ink/60" };
  }
  if (source === "environment") {
    return { text: "环境变量 · 已启用", className: "bg-bamboo/15 text-bamboo" };
  }
  return { text: "未配置", className: "bg-ink/10 text-ink/55" };
}

function Message({ state }: { state: PaymentSettingsFormState }) {
  if (state.error) {
    return (
      <p role="alert" className="rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar">
        {state.error}
      </p>
    );
  }
  if (state.saved) {
    return (
      <p role="status" className="rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">
        已保存。
      </p>
    );
  }
  return null;
}

function ClearForm({
  enabled,
  action,
  label,
}: {
  enabled: boolean;
  action: () => Promise<void>;
  label: string;
}) {
  if (!enabled) return null;
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm("确定清除后台保存的配置？清除后将回退到环境变量配置（如有）。")) {
          event.preventDefault();
        }
      }}
    >
      <button
        type="submit"
        className="h-9 rounded-full border border-cinnabar/40 px-4 text-xs font-medium text-cinnabar hover:bg-cinnabar/10"
      >
        {label}
      </button>
    </form>
  );
}

function WechatPayForm({
  state: initial,
  callbackBase,
}: {
  state: WechatPayAdminState;
  callbackBase: string;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(saveWechatPaySettingsAction, initialState);
  const [secrets, setSecrets] = useState({
    apiV3Key: "",
    privateKeyPem: "",
    platformCertPem: "",
  });
  useEffect(() => {
    if (!state.saved) return;
    setSecrets({ apiV3Key: "", privateKeyPem: "", platformCertPem: "" });
    router.refresh();
  }, [state, router]);

  const badge = sourceBadge(initial.source, initial.enabled);
  const enabledByDefault = initial.source === "database" ? initial.enabled : initial.source === "environment";

  return (
    <section className="rounded-2xl border border-ink/10 bg-white/60 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif-cn text-base font-bold">微信支付（V3 Native 扫码）</h2>
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${badge.className}`}>{badge.text}</span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-ink/55">
        回调地址（未填写自定义回调地址时使用）：<code className="rounded bg-ink/5 px-1">{callbackBase}/api/payments/callback/wechat</code>。私钥、APIv3 密钥与平台证书保存后仅显示「已保存」，留空提交表示保持原值。
      </p>
      <form action={formAction} className="mt-4 space-y-4">
        <Message state={state} />
        <label className="flex items-center gap-2 text-sm text-ink/80">
          <input type="checkbox" name="enabled" defaultChecked={enabledByDefault} className="h-4 w-4 accent-[#9e2a2b]" />
          启用微信支付
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="wechat-mchid">
              商户号（mchid）
            </label>
            <input id="wechat-mchid" name="mchid" defaultValue={initial.mchid} className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="wechat-appid">
              AppID
            </label>
            <input id="wechat-appid" name="appid" defaultValue={initial.appid} className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="wechat-cert-serial">
              商户 API 证书序列号
            </label>
            <input
              id="wechat-cert-serial"
              name="certSerial"
              defaultValue={initial.certSerial}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="wechat-notify">
              回调地址（可选）
            </label>
            <input
              id="wechat-notify"
              name="notifyUrl"
              defaultValue={initial.notifyUrl}
              placeholder="留空使用站点默认回调地址"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="wechat-apiv3">
              APIv3 密钥（32 位）
            </label>
            <input
              id="wechat-apiv3"
              name="apiV3Key"
              type="password"
              autoComplete="off"
              value={secrets.apiV3Key}
              onChange={(event) => setSecrets((prev) => ({ ...prev, apiV3Key: event.target.value }))}
              placeholder={initial.hasApiV3Key ? "已保存，留空保持不变" : ""}
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="wechat-private-key">
              商户 API 私钥（PEM）
            </label>
            <textarea
              id="wechat-private-key"
              name="privateKeyPem"
              rows={3}
              spellCheck={false}
              value={secrets.privateKeyPem}
              onChange={(event) => setSecrets((prev) => ({ ...prev, privateKeyPem: event.target.value }))}
              placeholder={
                initial.hasPrivateKey
                  ? "已保存，留空保持不变"
                  : "-----BEGIN PRIVATE KEY----- … -----END PRIVATE KEY-----"
              }
              className={textareaClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="wechat-platform-cert">
              微信支付平台证书（PEM）
            </label>
            <textarea
              id="wechat-platform-cert"
              name="platformCertPem"
              rows={3}
              spellCheck={false}
              value={secrets.platformCertPem}
              onChange={(event) =>
                setSecrets((prev) => ({ ...prev, platformCertPem: event.target.value }))
              }
              placeholder={
                initial.hasPlatformCert
                  ? "已保存，留空保持不变"
                  : "-----BEGIN CERTIFICATE----- … -----END CERTIFICATE-----"
              }
              className={textareaClass}
            />
            <p className={hintClass}>用于验证微信支付回调签名；也接受 PEM 公钥。</p>
          </div>
        </div>
        <button
          type="submit"
          disabled={pending}
          className="h-10 rounded-full bg-ink px-5 text-sm font-semibold text-paper transition-colors hover:bg-ink/90 disabled:opacity-60"
        >
          {pending ? "保存中…" : "保存微信支付配置"}
        </button>
      </form>
      <div className="mt-4 border-t border-ink/10 pt-3">
        <ClearForm
          enabled={initial.source === "database"}
          action={clearWechatPaySettingsAction}
          label="清除后台微信支付配置"
        />
      </div>
    </section>
  );
}

function AlipayForm({
  state: initial,
  callbackBase,
}: {
  state: AlipayAdminState;
  callbackBase: string;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(saveAlipaySettingsAction, initialState);
  const [secrets, setSecrets] = useState({ privateKeyPem: "", alipayPublicKeyPem: "" });
  useEffect(() => {
    if (!state.saved) return;
    setSecrets({ privateKeyPem: "", alipayPublicKeyPem: "" });
    router.refresh();
  }, [state, router]);

  const badge = sourceBadge(initial.source, initial.enabled);
  const enabledByDefault = initial.source === "database" ? initial.enabled : initial.source === "environment";

  return (
    <section className="rounded-2xl border border-ink/10 bg-white/60 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif-cn text-base font-bold">支付宝（电脑网站支付）</h2>
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${badge.className}`}>{badge.text}</span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-ink/55">
        异步通知地址：<code className="rounded bg-ink/5 px-1">{callbackBase}/api/payments/callback/alipay</code>。私钥与支付宝公钥保存后仅显示「已保存」，留空提交表示保持原值。
      </p>
      <form action={formAction} className="mt-4 space-y-4">
        <Message state={state} />
        <label className="flex items-center gap-2 text-sm text-ink/80">
          <input type="checkbox" name="enabled" defaultChecked={enabledByDefault} className="h-4 w-4 accent-[#9e2a2b]" />
          启用支付宝
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="alipay-app-id">
              AppID
            </label>
            <input id="alipay-app-id" name="appId" defaultValue={initial.appId} className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="alipay-gateway">
              网关地址（可选）
            </label>
            <input
              id="alipay-gateway"
              name="gatewayUrl"
              defaultValue={initial.gatewayUrl}
              placeholder="留空使用 https://openapi.alipay.com/gateway.do"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="alipay-private-key">
              应用私钥（PEM）
            </label>
            <textarea
              id="alipay-private-key"
              name="privateKeyPem"
              rows={3}
              spellCheck={false}
              value={secrets.privateKeyPem}
              onChange={(event) => setSecrets((prev) => ({ ...prev, privateKeyPem: event.target.value }))}
              placeholder={
                initial.hasPrivateKey
                  ? "已保存，留空保持不变"
                  : "-----BEGIN PRIVATE KEY----- … -----END PRIVATE KEY-----"
              }
              className={textareaClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="alipay-public-key">
              支付宝公钥（PEM）
            </label>
            <textarea
              id="alipay-public-key"
              name="alipayPublicKeyPem"
              rows={3}
              spellCheck={false}
              value={secrets.alipayPublicKeyPem}
              onChange={(event) =>
                setSecrets((prev) => ({ ...prev, alipayPublicKeyPem: event.target.value }))
              }
              placeholder={
                initial.hasAlipayPublicKey
                  ? "已保存，留空保持不变"
                  : "-----BEGIN PUBLIC KEY----- … -----END PUBLIC KEY-----"
              }
              className={textareaClass}
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={pending}
          className="h-10 rounded-full bg-ink px-5 text-sm font-semibold text-paper transition-colors hover:bg-ink/90 disabled:opacity-60"
        >
          {pending ? "保存中…" : "保存支付宝配置"}
        </button>
      </form>
      <div className="mt-4 border-t border-ink/10 pt-3">
        <ClearForm
          enabled={initial.source === "database"}
          action={clearAlipaySettingsAction}
          label="清除后台支付宝配置"
        />
      </div>
    </section>
  );
}

export function PaymentSettingsForm({
  wechat,
  alipay,
  callbackBase,
}: {
  wechat: WechatPayAdminState;
  alipay: AlipayAdminState;
  callbackBase: string;
}) {
  return (
    <div className="space-y-6">
      <WechatPayForm state={wechat} callbackBase={callbackBase} />
      <AlipayForm state={alipay} callbackBase={callbackBase} />
    </div>
  );
}
