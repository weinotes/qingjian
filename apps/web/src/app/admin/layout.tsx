import Link from "next/link";
import type { ReactNode } from "react";

import { CAPABILITIES, can, type Role } from "@qingjian/core";
import { BrandMark } from "@qingjian/ui";

import { AdminNav } from "@/components/admin/nav";
import { requireAdmin } from "@/lib/session";

import { logout } from "@/lib/auth-actions";

const ROLE_LABELS: Record<Role, string> = {
  super_admin: "系统管理员",
  secretary: "秘书处",
  finance: "财务",
  editor: "内容编辑",
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await requireAdmin();
  const roleText = session.roles.map((role) => ROLE_LABELS[role]).join(" / ");
  const allowedCapabilities = CAPABILITIES.filter((capability) => can(session.roles, capability));

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="border-b border-ink/10 bg-white/50">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <Link href="/admin" className="flex items-center gap-2.5">
            <BrandMark size={34} />
            <span className="font-serif-cn text-lg font-bold">
              青简
              <span className="ml-1.5 text-xs font-semibold tracking-wide text-bamboo">
                管理后台
              </span>
            </span>
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-ink/60 sm:inline">
              {session.user.name}（{roleText}）
            </span>
            <Link className="text-ink/60 transition-colors hover:text-ink" href="/">
              返回门户
            </Link>
            <form action={logout}>
              <button
                type="submit"
                className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/80 transition-colors hover:bg-ink/5"
              >
                退出登录
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-6 sm:px-8">
        <AdminNav allowedCapabilities={allowedCapabilities} />
        {children}
      </main>
    </div>
  );
}
