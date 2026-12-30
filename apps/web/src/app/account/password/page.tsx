/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import { eq, user as userTable } from "@qingjian/core";

import { ChangePasswordForm } from "@/components/account/change-password-form";
import { TwoFactorPanel } from "@/components/account/two-factor-panel";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "账号安全 · 青简", robots: { index: false, follow: false } };

export default async function ChangePasswordPage() {
  const currentUser = await requireUser();
  const rows = await getDb()
    .select({ twoFactorEnabled: userTable.twoFactorEnabled })
    .from(userTable)
    .where(eq(userTable.id, currentUser.id));
  const twoFactorEnabled = rows[0]?.twoFactorEnabled === true;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-paper px-5 py-12">
      <div className="w-full max-w-md">
        <h1 className="font-serif-cn text-2xl font-bold">账号安全</h1>
        <p className="mt-1.5 text-sm text-ink/60">
          当前账号：{currentUser.email}。修改密码成功后所有设备上的登录会话将失效，需要重新登录。
        </p>
        <div className="mt-6 rounded-2xl border border-ink/10 bg-white/70 p-6">
          <h2 className="font-serif-cn text-lg font-bold">修改登录密码</h2>
          <div className="mt-4">
            <ChangePasswordForm />
          </div>
        </div>
        <div className="mt-6 rounded-2xl border border-ink/10 bg-white/70 p-6">
          <h2 className="font-serif-cn text-lg font-bold">两步验证（TOTP）</h2>
          <div className="mt-4">
            <TwoFactorPanel enabled={twoFactorEnabled} />
          </div>
        </div>
        <p className="mt-6 text-center text-sm text-ink/55">
          <Link className="transition-colors hover:text-ink" href="/member">
            返回会员中心
          </Link>
          {" · "}
          <Link className="transition-colors hover:text-ink" href="/">
            返回门户
          </Link>
        </p>
      </div>
    </main>
  );
}
