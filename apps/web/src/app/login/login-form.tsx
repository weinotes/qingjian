/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { buildLoginRequest } from "@/lib/auth-login";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";

export default function LoginForm({
  nextPath,
  oauthProviders = [],
}: {
  nextPath?: string | null;
  oauthProviders?: { id: string; label: string }[];
}) {
  const router = useRouter();
  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");
  const [step, setStep] = useState<"credentials" | "two-factor">("credentials");
  const [code, setCode] = useState("");
  const [useBackupCode, setUseBackupCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function finishLogin() {
    router.replace(nextPath || "/member");
    router.refresh();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const request = buildLoginRequest(account, password);
      const response = await fetch(request.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request.body),
      });
      if (!response.ok) {
        setError("登录失败，请检查账号和密码。");
        return;
      }
      const data = (await response.json().catch(() => null)) as { twoFactorRedirect?: boolean } | null;
      if (data?.twoFactorRedirect) {
        setStep("two-factor");
        setCode("");
        setUseBackupCode(false);
        return;
      }
      finishLogin();
    } catch {
      setError("网络异常，请稍后重试。");
    } finally {
      setPending(false);
    }
  }

  async function onVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const endpoint = useBackupCode
        ? "/api/auth/two-factor/verify-backup-code"
        : "/api/auth/two-factor/verify-totp";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });
      if (!response.ok) {
        setError(useBackupCode ? "备用恢复码无效或已被使用。" : "验证码不正确或已过期，请重试。");
        return;
      }
      finishLogin();
    } catch {
      setError("网络异常，请稍后重试。");
    } finally {
      setPending(false);
    }
  }

  async function startSocial(provider: string) {
    setError(null);
    setPending(true);
    try {
      const response = await fetch("/api/auth/sign-in/social", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          callbackURL: nextPath || "/member",
          errorCallbackURL: "/login?oauth_error=1",
        }),
      });
      if (!response.ok) {
        setError("第三方登录发起失败，请稍后重试。");
        return;
      }
      const data = (await response.json().catch(() => null)) as { url?: string } | null;
      if (!data?.url) {
        setError("第三方登录发起失败，请稍后重试。");
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("网络异常，请稍后重试。");
    } finally {
      setPending(false);
    }
  }

  if (step === "two-factor") {
    return (
      <form className="mt-6 space-y-4" onSubmit={onVerify}>
        <p className="rounded-xl bg-paper/70 px-4 py-2.5 text-xs leading-relaxed text-ink/65">
          {useBackupCode
            ? "请输入一枚未使用过的备用恢复码（每个恢复码仅可使用一次）。"
            : "该账号已开启两步验证，请输入身份验证器中的 6 位验证码。"}
        </p>
        <div>
          <label className="block text-sm font-medium text-ink/80" htmlFor="twoFactorCode">
            {useBackupCode ? "备用恢复码" : "验证码"}
          </label>
          <input
            id="twoFactorCode"
            name="code"
            type="text"
            inputMode={useBackupCode ? "text" : "numeric"}
            autoComplete="one-time-code"
            required
            autoFocus
            value={code}
            onChange={(event) => setCode(event.target.value)}
            className={inputClass}
            placeholder={useBackupCode ? "请输入备用恢复码" : "6 位数字"}
          />
        </div>
        {error ? (
          <p className="rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 w-full items-center justify-center rounded-full bg-ink text-sm font-semibold text-paper transition-colors hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "验证中…" : "验证并登录"}
        </button>
        <div className="flex items-center justify-between text-xs">
          <button
            type="button"
            className="font-medium text-bamboo hover:underline"
            onClick={() => {
              setUseBackupCode((value) => !value);
              setCode("");
              setError(null);
            }}
          >
            {useBackupCode ? "改用验证器验证码" : "使用备用恢复码"}
          </button>
          <button
            type="button"
            className="text-ink/55 hover:text-ink"
            onClick={() => {
              setStep("credentials");
              setCode("");
              setError(null);
            }}
          >
            返回重新输入密码
          </button>
        </div>
      </form>
    );
  }

  return (
    <>
      <form className="mt-6 space-y-4" onSubmit={onSubmit}>
        <div>
          <label className="block text-sm font-medium text-ink/80" htmlFor="account">
            账号
          </label>
          <input
            id="account"
            name="account"
            type="text"
            autoComplete="username"
            required
            value={account}
            onChange={(event) => setAccount(event.target.value)}
            className={inputClass}
            placeholder="用户名或邮箱，例如 admin"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-ink/80" htmlFor="password">
            密码
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={inputClass}
            placeholder="请输入密码"
          />
        </div>
        {error ? (
          <p className="rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 w-full items-center justify-center rounded-full bg-ink text-sm font-semibold text-paper transition-colors hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "登录中…" : "登录"}
        </button>
      </form>
      {oauthProviders.length > 0 ? (
        <div className="mt-6">
          <div className="flex items-center gap-3 text-xs text-ink/45">
            <span className="h-px flex-1 bg-ink/10" />
            或使用第三方账号登录
            <span className="h-px flex-1 bg-ink/10" />
          </div>
          <div className="mt-4 grid gap-2">
            {oauthProviders.map((provider) => (
              <button
                key={provider.id}
                type="button"
                disabled={pending}
                onClick={() => void startSocial(provider.id)}
                className="inline-flex h-11 w-full items-center justify-center rounded-full border border-ink/15 bg-white text-sm font-medium text-ink/80 transition-colors hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pending ? "跳转中…" : `使用${provider.label}`}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </>
  );
}
