/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { brand } from "@qingjian/shared";
import { BrandMark } from "@qingjian/ui";

import { getSessionUser } from "@/lib/session";

import RegisterForm from "./register-form";

export const metadata: Metadata = {
  title: `注册会员账号 · ${brand.fullName}`,
  robots: { index: false, follow: false },
};

export default async function RegisterPage() {
  const user = await getSessionUser();
  if (user) redirect("/member");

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
          <h1 className="font-serif-cn text-xl font-bold">注册会员账号</h1>
          <p className="mt-1.5 text-sm text-ink/60">注册后即可在线提交入会申请。</p>
          <RegisterForm />
        </div>
        <p className="mt-6 text-center text-sm text-ink/60">
          已有账号？
          <Link className="ml-1 font-medium text-bamboo hover:underline" href="/login">
            直接登录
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
