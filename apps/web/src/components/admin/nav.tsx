/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import type { Capability } from "@qingjian/core";
import { BrandMark } from "@qingjian/ui";

import { WechatBrowserNotice } from "@/components/wechat-browser-notice";
import { logout } from "@/lib/auth-actions";
import { APP_VERSION } from "@/lib/version";

interface NavItem {
  href: string;
  label: string;
  capability?: Capability;
}

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  { label: "概览", items: [{ href: "/admin", label: "仪表盘" }] },
  {
    label: "内容",
    items: [
      { href: "/admin/posts", label: "文章与公告", capability: "content.manage" },
      { href: "/admin/categories", label: "栏目", capability: "content.manage" },
      { href: "/admin/pages", label: "单页", capability: "content.manage" },
      { href: "/admin/works", label: "会员作品", capability: "content.manage" },
      { href: "/admin/banners", label: "首页宣传图", capability: "content.manage" },
      { href: "/admin/media", label: "媒体库", capability: "media.manage" },
    ],
  },
  {
    label: "会员",
    items: [
      { href: "/admin/members/applications", label: "入会审核", capability: "members.review" },
      { href: "/admin/members", label: "会员档案", capability: "members.export" },
      { href: "/admin/member-types", label: "会员类型", capability: "members.edit" },
      { href: "/admin/branches", label: "分支机构", capability: "members.edit" },
    ],
  },
  {
    label: "财务",
    items: [
      { href: "/admin/orders", label: "会费订单", capability: "orders.view" },
      { href: "/admin/reconcile", label: "支付对账", capability: "orders.view" },
      { href: "/admin/donations", label: "捐赠登记", capability: "payments.confirm_offline" },
      { href: "/admin/payments", label: "支付设置", capability: "settings.manage" },
    ],
  },
  {
    label: "活动与治理",
    items: [
      { href: "/admin/activities", label: "活动管理", capability: "activities.manage" },
      { href: "/admin/papers", label: "征文评审", capability: "content.manage" },
      { href: "/admin/elections", label: "换届选举", capability: "members.review" },
    ],
  },
  {
    label: "系统",
    items: [
      { href: "/admin/notifications", label: "通知模板", capability: "notifications.send" },
      { href: "/admin/audit", label: "操作日志", capability: "audit.view" },
      { href: "/admin/admins", label: "管理员", capability: "admins.manage" },
      { href: "/admin/oauth", label: "第三方登录", capability: "settings.manage" },
      { href: "/admin/settings", label: "系统设置", capability: "settings.manage" },
      { href: "/admin/updates", label: "系统更新", capability: "settings.manage" },
      { href: "/admin/backup", label: "数据备份", capability: "settings.manage" },
      { href: "/admin/api", label: "开放 API", capability: "settings.manage" },
      { href: "/admin/webhooks", label: "Webhook", capability: "settings.manage" },
    ],
  },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  if (href === "/admin/members") {
    return (
      pathname.startsWith("/admin/members") && !pathname.startsWith("/admin/members/applications")
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function BrandLockup() {
  return (
    <Link href="/admin" className="flex items-center gap-2.5">
      <BrandMark size={32} />
      <span className="font-serif-cn text-base font-bold text-paper">
        青简
        <span className="ml-1.5 text-xs font-semibold tracking-wide text-gold">管理后台</span>
      </span>
    </Link>
  );
}

function NavList({
  allowedCapabilities,
  pathname,
  onNavigate,
}: {
  allowedCapabilities: Capability[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="后台导航" className="space-y-5">
      {NAV_GROUPS.map((group) => {
        const visible = group.items.filter(
          (item) => !item.capability || allowedCapabilities.includes(item.capability),
        );
        if (visible.length === 0) return null;
        return (
          <div key={group.label}>
            <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-wider text-ink/40">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {visible.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={`block rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? "bg-bamboo/10 text-bamboo shadow-[inset_2px_0_0_var(--color-bamboo)]"
                          : "text-ink/70 hover:bg-ink/5 hover:text-ink"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

export function AdminShell({
  allowedCapabilities,
  userName,
  roleText,
  children,
}: {
  allowedCapabilities: Capability[];
  userName: string;
  roleText: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  return (
    <div className="flex min-h-dvh bg-paper">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 lg:flex lg:flex-col">
        <div className="flex h-full w-full flex-col border-r border-ink/10 bg-white/60">
          <div className="border-b-2 border-bamboo/80 bg-ink px-4 py-4">
            <BrandLockup />
          </div>
          <div className="flex-1 overflow-y-auto px-3 py-4">
            <NavList allowedCapabilities={allowedCapabilities} pathname={pathname} />
          </div>
          <p className="border-t border-ink/10 px-4 py-3 text-[11px] text-ink/40">
            青简 · 开源学术团体 CMS · v{APP_VERSION}
          </p>
        </div>
      </aside>

      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="关闭菜单"
            className="absolute inset-0 bg-ink/45"
            onClick={() => setDrawerOpen(false)}
          />
          <div
            id="admin-mobile-nav"
            role="dialog"
            aria-modal="true"
            aria-label="后台导航"
            className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-paper shadow-xl"
          >
            <div className="flex items-center justify-between border-b-2 border-bamboo/80 bg-ink px-4 py-3">
              <BrandLockup />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-full border border-paper/25 px-3 py-1 text-xs font-medium text-paper/85 transition-colors hover:bg-white/10"
              >
                关闭
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4">
              <NavList
                allowedCapabilities={allowedCapabilities}
                pathname={pathname}
                onNavigate={() => setDrawerOpen(false)}
              />
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b-2 border-bamboo/80 bg-ink text-paper/80">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="打开后台菜单"
                aria-controls="admin-mobile-nav"
                aria-expanded={drawerOpen}
                onClick={() => setDrawerOpen(true)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-paper/25 text-paper/85 transition-colors hover:bg-white/10 lg:hidden"
              >
                <svg
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  className="h-5 w-5"
                  aria-hidden="true"
                >
                  <path d="M3 5h14M3 10h14M3 15h14" />
                </svg>
              </button>
              <span className="hidden text-xs tracking-wide text-paper/50 lg:inline">
                管理后台
              </span>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <span className="hidden text-paper/55 sm:inline">
                {userName}（{roleText}）
              </span>
              <Link className="text-paper/70 transition-colors hover:text-paper" href="/account/password">
                修改密码
              </Link>
              <Link className="text-paper/70 transition-colors hover:text-paper" href="/">
                返回门户
              </Link>
              <form action={logout}>
                <button
                  type="submit"
                  className="rounded-full border border-paper/25 px-3 py-1.5 text-xs font-medium text-paper/85 transition-colors hover:bg-white/10"
                >
                  退出登录
                </button>
              </form>
            </div>
          </div>
        </header>
        <WechatBrowserNotice />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
