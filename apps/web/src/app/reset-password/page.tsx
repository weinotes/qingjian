/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import { brand } from "@qingjian/shared";
import { BrandMark } from "@qingjian/ui";

import ResetPasswordForm from "./reset-password-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `重置密码 · ${brand.fullName}`,
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const { token, error } = await searchParams;
  const validToken = typeof token === "string" && token.length > 0 ? token : null;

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
          <h1 className="font-serif-cn text-xl font-bold">重置密码</h1>
          {validToken ? (
            <>
              <p className="mt-1.5 text-sm text-ink/60">请设置新的登录密码（至少 8 位）。</p>
              <ResetPasswordForm token={validToken} />
            </>
          ) : (
            <div
              className="mt-5 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar"
              role="alert"
            >
              {error
                ? "重置链接无效或已过期，请重新申请找回密码。"
                : "缺少重置令牌，请通过邮件中的链接打开本页。"}
              <div className="mt-2">
                <Link className="font-medium underline" href="/forgot-password">
                  重新申请重置邮件
                </Link>
              </div>
            </div>
          )}
        </div>
        <p className="mt-6 text-center text-sm text-ink/60">
          <Link className="font-medium text-bamboo hover:underline" href="/login">
            返回登录
          </Link>
        </p>
      </div>
    </main>
  );
}
