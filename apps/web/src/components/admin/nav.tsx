/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import type { Capability } from "@qingjian/core";

const items = [
  { href: "/admin", label: "仪表盘" },
  { href: "/admin/posts", label: "文章与公告", capability: "content.manage" },
  { href: "/admin/categories", label: "栏目", capability: "content.manage" },
  { href: "/admin/pages", label: "单页", capability: "content.manage" },
  { href: "/admin/members/applications", label: "入会审核", capability: "members.review" },
  { href: "/admin/members", label: "会员档案", capability: "members.export" },
  { href: "/admin/member-types", label: "会员类型", capability: "members.edit" },
  { href: "/admin/branches", label: "分支机构", capability: "members.edit" },
  { href: "/admin/orders", label: "会费订单", capability: "orders.view" },
  { href: "/admin/reconcile", label: "支付对账", capability: "orders.view" },
  { href: "/admin/donations", label: "捐赠登记", capability: "payments.confirm_offline" },
  { href: "/admin/activities", label: "活动管理", capability: "activities.manage" },
  { href: "/admin/papers", label: "征文评审", capability: "content.manage" },
  { href: "/admin/elections", label: "换届选举", capability: "members.review" },
  { href: "/admin/media", label: "媒体库", capability: "media.manage" },
  { href: "/admin/notifications", label: "通知模板", capability: "notifications.send" },
  { href: "/admin/audit", label: "操作日志", capability: "audit.view" },
  { href: "/admin/admins", label: "管理员", capability: "admins.manage" },
  { href: "/admin/settings", label: "系统设置", capability: "settings.manage" },
  { href: "/admin/backup", label: "数据备份", capability: "settings.manage" },
  { href: "/admin/api", label: "开放 API", capability: "settings.manage" },
  { href: "/admin/webhooks", label: "Webhook", capability: "settings.manage" },
] satisfies { href: string; label: string; capability?: Capability }[];

export function AdminNav({ allowedCapabilities }: { allowedCapabilities: Capability[] }) {
  const pathname = usePathname();
  return (
    <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-ink/10 text-sm">
      {items
        .filter((item) => !item.capability || allowedCapabilities.includes(item.capability))
        .map((item) => {
          let active: boolean;
          if (item.href === "/admin") active = pathname === "/admin";
          else if (item.href === "/admin/members")
            active =
              pathname.startsWith("/admin/members") &&
              !pathname.startsWith("/admin/members/applications");
          else active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`shrink-0 border-b-2 px-3.5 py-2 font-medium transition-colors ${
                active
                  ? "border-bamboo bg-bamboo/5 text-bamboo"
                  : "border-transparent text-ink/65 hover:border-ink/15 hover:text-ink"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
    </nav>
  );
}
