/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { brand } from "@qingjian/shared";
import { BrandMark } from "@qingjian/ui";

import { getRolesForUser, getSessionUser } from "@/lib/session";
import { getEnabledOauthProviders } from "@/lib/oauth/config";
import { safeNextPath } from "@/lib/auth-login";

import LoginForm from "./login-form";

export const metadata: Metadata = {
  title: `登录 · ${brand.fullName}`,
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    setup?: string;
    password_changed?: string;
    password_reset?: string;
    account_deleted?: string;
    oauth_error?: string;
    next?: string;
  }>;
}) {
  const { setup, password_changed, password_reset, account_deleted, oauth_error, next } =
    await searchParams;
  const nextPath = safeNextPath(next);
  const user = await getSessionUser();
  if (user) {
    const roles = await getRolesForUser(user.id);
    const fallback = roles.length > 0 ? "/admin" : "/member";
    const destination =
      nextPath && (roles.length > 0 || !nextPath.startsWith("/admin")) ? nextPath : fallback;
    redirect(destination);
  }

  const oauthProviders = await getEnabledOauthProviders();

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-paper px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-3">
          <BrandMark size={48} />
          <span className="font-serif-cn text-2xl font-bold tracking-wide">
            青简
            <span className="ml-2 text-sm font-semibold tracking-[0.12em] text-bamboo">
              {brand.name.toUpperCase()}
            </span>
          </span>
        </div>
        <div className="mt-8 rounded-2xl border border-ink/10 border-t-4 border-t-bamboo bg-white/80 p-7 shadow-sm">
          <h1 className="font-serif-cn text-xl font-bold">登录青简</h1>
          <p className="mt-1.5 text-sm text-ink/60">会员与管理员使用同一入口登录。</p>
          {password_changed === "1" ? (
            <p
              className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo"
              role="status"
            >
              密码已修改，请使用新密码重新登录。
            </p>
          ) : null}
          {password_reset === "1" ? (
            <p
              className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo"
              role="status"
            >
              密码已重置，请使用新密码登录。
            </p>
          ) : null}
          {account_deleted === "1" ? (
            <p
              className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo"
              role="status"
            >
              账号已注销，感谢您的使用。
            </p>
          ) : null}
          {setup === "done" ? (
            <p
              className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo"
              role="status"
            >
              安装已完成，请使用刚创建的管理员账号登录。
            </p>
          ) : null}
          {oauth_error === "1" ? (
            <p
              className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar"
              role="alert"
            >
              第三方登录未完成或失败，请重试，或改用账号密码登录。
            </p>
          ) : null}
          <LoginForm nextPath={nextPath} oauthProviders={oauthProviders} />
        </div>
        <p className="mt-3 text-center text-sm text-ink/60">
          <Link className="font-medium text-bamboo hover:underline" href="/forgot-password">
            忘记密码？
          </Link>
        </p>
        <p className="mt-3 text-center text-sm text-ink/60">
          还没有账号？
          <Link className="ml-1 font-medium text-bamboo hover:underline" href="/register">
            注册会员账号
          </Link>
        </p>
        <p className="mt-3 text-center text-sm text-ink/55">
          <Link className="transition-colors hover:text-ink" href="/">
            ← 返回青简门户
          </Link>
        </p>
      </div>
    </main>
  );
}
