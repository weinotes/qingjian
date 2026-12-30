/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { and, count, eq, isNull, notification } from "@qingjian/core";
import { BrandMark } from "@qingjian/ui";

import { PortalNav, type PortalNavItem } from "@/components/portal-nav";
import { WechatBrowserNotice } from "@/components/wechat-browser-notice";
import { logout } from "@/lib/auth-actions";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";

const MEMBER_NAV: PortalNavItem[] = [
  { href: "/member", label: "会员中心" },
  { href: "/member/orders", label: "会费订单" },
  { href: "/member/card", label: "电子会员卡" },
  { href: "/member/works", label: "我的作品" },
  { href: "/member/profile", label: "个人资料" },
  { href: "/account/password", label: "修改密码" },
];

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function MemberLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const [unreadRow] = await getDb()
    .select({ value: count() })
    .from(notification)
    .where(and(eq(notification.userId, user.id), isNull(notification.readAt)));
  const unreadCount = unreadRow?.value ?? 0;
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="border-b-2 border-bamboo/80 bg-paper">
        <div className="bg-ink text-paper/70">
          <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-2 text-xs sm:px-8">
            <span className="hidden tracking-wide sm:inline">青简 · 会员服务平台</span>
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="text-paper/55">{user.email}</span>
              <Link
                className="transition-colors hover:text-paper"
                href="/member#notifications"
              >
                消息通知{unreadCount > 0 ? `（${unreadCount}）` : ""}
              </Link>
              <Link className="transition-colors hover:text-paper" href="/">
                返回门户
              </Link>
              <form action={logout}>
                <button type="submit" className="transition-colors hover:text-paper">
                  退出登录
                </button>
              </form>
            </span>
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <Link href="/member" className="flex items-center gap-3">
            <BrandMark size={44} />
            <span className="leading-tight">
              <span className="block font-serif-cn text-xl font-bold tracking-wide">
                青简
                <span className="ml-1.5 text-sm font-semibold tracking-wide text-bamboo">
                  会员中心
                </span>
              </span>
              <span className="mt-0.5 block text-[10px] tracking-[0.2em] text-ink/45">
                QINGJIAN MEMBER CENTER
              </span>
            </span>
          </Link>
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium text-ink/80">{user.name}</p>
            <p className="text-[11px] text-ink/45">欢迎回来</p>
          </div>
        </div>

        <div className="bg-bamboo text-paper">
          <div className="mx-auto w-full max-w-4xl px-5 sm:px-8">
            <PortalNav items={MEMBER_NAV} />
          </div>
        </div>
      </header>

      <WechatBrowserNotice />

      <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-8 sm:px-8">{children}</main>

      <footer className="border-t border-ink/10 py-5 text-center text-xs text-ink/45">
        © {new Date().getFullYear()} 青简 Qingjian ·{" "}
        <Link className="transition-colors hover:text-ink" href="/">
          返回门户
        </Link>
      </footer>
    </div>
  );
}
