"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/admin", label: "仪表盘" },
  { href: "/admin/posts", label: "文章与公告" },
  { href: "/admin/categories", label: "栏目" },
  { href: "/admin/pages", label: "单页" },
  { href: "/admin/members/applications", label: "入会审核" },
  { href: "/admin/members", label: "会员档案" },
  { href: "/admin/member-types", label: "会员类型" },
  { href: "/admin/orders", label: "会费订单" },
  { href: "/admin/activities", label: "活动管理" },
  { href: "/admin/media", label: "媒体库" },
  { href: "/admin/admins", label: "管理员" },
  { href: "/admin/settings", label: "系统设置" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-ink/10 pb-2 text-sm">
      {items.map((item) => {
        let active: boolean;
        if (item.href === "/admin") active = pathname === "/admin";
        else if (item.href === "/admin/members")
          active = pathname.startsWith("/admin/members") && !pathname.startsWith("/admin/members/applications");
        else active = pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`shrink-0 rounded-full px-4 py-1.5 font-medium transition-colors ${
              active ? "bg-ink text-paper" : "text-ink/65 hover:bg-ink/5 hover:text-ink"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
