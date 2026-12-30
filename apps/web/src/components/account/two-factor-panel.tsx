/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";

interface TotpSetup {
  uri: string;
  backupCodes: string[];
  secret: string;
}

function extractSecret(uri: string): string {
  try {
    return new URL(uri).searchParams.get("secret") ?? "";
  } catch {
    return "";
  }
}

async function readApiError(response: Response, fallback: string): Promise<string> {
  try {
    const data = (await response.json()) as { message?: string };
    return data.message || fallback;
  } catch {
    return fallback;
  }
}

export function TwoFactorPanel({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [setup, setSetup] = useState<TotpSetup | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!setup) {
      setQrDataUrl(null);
      return;
    }
    let cancelled = false;
    import("qrcode")
      .then((mod) =>
        mod.toDataURL(setup.uri, { margin: 1, width: 180, errorCorrectionLevel: "M" }),
      )
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [setup]);

  async function startEnable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const response = await fetch("/api/auth/two-factor/enable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, method: "totp" }),
      });
      if (!response.ok) {
        setError(await readApiError(response, "开启失败，请检查当前密码是否正确。"));
        return;
      }
      const data = (await response.json()) as { totpURI?: string; backupCodes?: string[] };
      if (!data.totpURI || !data.backupCodes) {
        setError("开启失败：服务端未返回验证器密钥。");
        return;
      }
      setSetup({
        uri: data.totpURI,
        backupCodes: data.backupCodes,
        secret: extractSecret(data.totpURI),
      });
      setPassword("");
      setCode("");
    } catch {
      setError("网络异常，请稍后重试。");
    } finally {
      setPending(false);
    }
  }

  async function confirmEnable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const response = await fetch("/api/auth/two-factor/verify-totp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });
      if (!response.ok) {
        setError(await readApiError(response, "验证码不正确，请核对验证器后重试。"));
        return;
      }
      setSetup(null);
      setCode("");
      router.refresh();
    } catch {
      setError("网络异常，请稍后重试。");
    } finally {
      setPending(false);
    }
  }

  async function disable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const response = await fetch("/api/auth/two-factor/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!response.ok) {
        setError(await readApiError(response, "关闭失败，请检查当前密码是否正确。"));
        return;
      }
      setPassword("");
      router.refresh();
    } catch {
      setError("网络异常，请稍后重试。");
    } finally {
      setPending(false);
    }
  }

  if (setup) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-ink/70">
          请使用 Google Authenticator、Microsoft Authenticator 等验证器 App 扫描下方二维码，或手动输入密钥。
        </p>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrDataUrl}
              alt="两步验证二维码"
              className="h-[180px] w-[180px] shrink-0 rounded-xl border border-ink/10 bg-white p-2"
            />
          ) : (
            <div className="flex h-[180px] w-[180px] shrink-0 items-center justify-center rounded-xl border border-dashed border-ink/15 text-xs text-ink/45">
              二维码生成中…
            </div>
          )}
          <div className="min-w-0 text-xs leading-relaxed text-ink/65">
            <p className="font-medium text-ink/80">手动输入密钥</p>
            <p className="mt-1 break-all rounded-lg bg-paper/70 px-2.5 py-1.5 font-mono text-[11px] text-ink/75">
              {setup.secret || setup.uri}
            </p>
            <p className="mt-2 font-medium text-ink/80">备用恢复码（仅展示一次，请立即妥善保存）</p>
            <div className="mt-1 grid grid-cols-2 gap-1 rounded-lg bg-paper/70 p-2 font-mono text-[11px] text-ink/75">
              {setup.backupCodes.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </div>
        </div>
        <form className="space-y-3" onSubmit={confirmEnable}>
          <div>
            <label className="block text-sm font-medium text-ink/80" htmlFor="totp-enable-code">
              输入验证器生成的 6 位验证码以完成开启
            </label>
            <input
              id="totp-enable-code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              value={code}
              onChange={(event) => setCode(event.target.value)}
              className={inputClass}
              placeholder="例如 123456"
            />
          </div>
          {error ? (
            <p className="rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={pending}
              className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90 disabled:opacity-60"
            >
              {pending ? "验证中…" : "完成开启"}
            </button>
            <button
              type="button"
              className="inline-flex h-10 items-center rounded-full border border-ink/15 px-4 text-sm font-medium text-ink/70 hover:bg-ink/5"
              onClick={() => {
                setSetup(null);
                setError(null);
              }}
            >
              取消
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (enabled) {
    return (
      <div className="space-y-4">
        <p className="inline-flex rounded-full bg-bamboo/15 px-3 py-1 text-xs font-semibold text-bamboo">
          已开启两步验证
        </p>
        <p className="text-sm text-ink/70">
          登录时需要额外输入验证器动态验证码。关闭两步验证需要再次验证当前密码。
        </p>
        <form className="space-y-3" onSubmit={disable}>
          <div>
            <label className="block text-sm font-medium text-ink/80" htmlFor="totp-disable-password">
              当前密码
            </label>
            <input
              id="totp-disable-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={inputClass}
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
            className="inline-flex h-10 items-center rounded-full border border-cinnabar/40 px-5 text-sm font-semibold text-cinnabar hover:bg-cinnabar/10 disabled:opacity-60"
          >
            {pending ? "处理中…" : "关闭两步验证"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink/70">
        开启后，登录账号时除密码外还需输入验证器 App（如 Google Authenticator）生成的 6 位动态验证码，可显著提升后台与会员账号安全。
      </p>
      <form className="space-y-3" onSubmit={startEnable}>
        <div>
          <label className="block text-sm font-medium text-ink/80" htmlFor="totp-enable-password">
            当前密码
          </label>
          <input
            id="totp-enable-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={inputClass}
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
          className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90 disabled:opacity-60"
        >
          {pending ? "处理中…" : "开启两步验证"}
        </button>
      </form>
    </div>
  );
}
