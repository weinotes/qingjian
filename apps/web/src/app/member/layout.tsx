import Link from "next/link";
import type { ReactNode } from "react";

import { and, count, eq, isNull, notification } from "@qingjian/core";
import { BrandMark } from "@qingjian/ui";

import { logout } from "@/lib/auth-actions";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";

export default async function MemberLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const [unreadRow] = await getDb()
    .select({ value: count() })
    .from(notification)
    .where(and(eq(notification.userId, user.id), isNull(notification.readAt)));
  const unreadCount = unreadRow?.value ?? 0;
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="border-b border-ink/10 bg-white/50">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <Link href="/member" className="flex items-center gap-2.5">
            <BrandMark size={34} />
            <span className="font-serif-cn text-lg font-bold">
              青简
              <span className="ml-1.5 text-xs font-semibold tracking-wide text-bamboo">会员中心</span>
            </span>
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-ink/60 sm:inline">{user.email}</span>
            <Link className="text-ink/70 transition-colors hover:text-ink" href="/member#notifications">
              消息通知{unreadCount > 0 ? ` (${unreadCount})` : ""}
            </Link>
            <Link className="text-ink/70 transition-colors hover:text-ink" href="/member/orders">
              会费订单
            </Link>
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
      <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-8 sm:px-8">{children}</main>
    </div>
  );
}
