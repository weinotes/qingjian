/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import {
  count,
  eq,
  feeOrder,
  member,
  membershipApplication,
  post,
  sql,
} from "@qingjian/core";

import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { getOrgTerm } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "仪表盘 · 青简管理后台",
};

function formatYuan(fen: number): string {
  return (fen / 100).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default async function AdminDashboardPage() {
  const session = await requireAdmin();
  const orgTerm = await getOrgTerm();
  const db = getDb();

  const [[membersTotal], [membersActive], [applicationsPending], [ordersPending], [postsPublished], [revenue]] =
    await Promise.all([
      db.select({ value: count() }).from(member),
      db.select({ value: count() }).from(member).where(eq(member.status, "active")),
      db
        .select({ value: count() })
        .from(membershipApplication)
        .where(eq(membershipApplication.status, "submitted")),
      db.select({ value: count() }).from(feeOrder).where(eq(feeOrder.status, "pending")),
      db.select({ value: count() }).from(post).where(eq(post.status, "published")),
      db
        .select({ value: sql<number>`coalesce(sum(${feeOrder.amount}), 0)::int` })
        .from(feeOrder)
        .where(eq(feeOrder.status, "paid")),
    ]);

  const stats = [
    { label: "会员总数", value: String(membersTotal?.value ?? 0), note: "全部会员档案" },
    { label: "有效会员", value: String(membersActive?.value ?? 0), note: "当前有效期内" },
    { label: "待审核入会", value: String(applicationsPending?.value ?? 0), note: "等待秘书处处理" },
    { label: "待处理订单", value: String(ordersPending?.value ?? 0), note: "待支付或待核销" },
    { label: "已发布内容", value: String(postsPublished?.value ?? 0), note: "文章与公告" },
    { label: "累计会费收入", value: `¥ ${formatYuan(revenue?.value ?? 0)}`, note: "仅统计已支付订单" },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif-cn text-2xl font-bold sm:text-3xl">仪表盘</h1>
          <p className="mt-1.5 text-sm text-ink/60">
            欢迎回来，{session.user.name}。这里是{orgTerm}日常运转的概览。
          </p>
        </div>
      </div>

      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-ink/10 bg-white/60 p-5"
          >
            <p className="text-sm text-ink/60">{stat.label}</p>
            <p className="mt-2 font-serif-cn text-3xl font-bold tabular-nums">{stat.value}</p>
            <p className="mt-1.5 text-xs text-ink/50">{stat.note}</p>
          </div>
        ))}
      </section>

      <section className="mt-8 grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-ink/10 bg-white/60 p-6">
          <h2 className="font-serif-cn text-lg font-bold">待办提醒</h2>
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex items-center justify-between gap-4">
              <span className="text-ink/75">待审核入会申请</span>
              <span className="font-semibold tabular-nums">{applicationsPending?.value ?? 0} 份</span>
            </li>
            <li className="flex items-center justify-between gap-4">
              <span className="text-ink/75">待处理会费订单</span>
              <span className="font-semibold tabular-nums">{ordersPending?.value ?? 0} 笔</span>
            </li>
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-ink/50">
            请前往「入会审核」处理申请，或前往「会费订单」核对到账并完成对公转账核销。
          </p>
        </div>
        <div className="rounded-2xl border border-ink/10 bg-white/60 p-6">
          <h2 className="font-serif-cn text-lg font-bold">当前版本范围</h2>
          <ul className="mt-4 space-y-2.5 text-sm text-ink/75">
            <li className="flex items-center gap-2">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-bamboo" />
              内容、会员、会费与对公核销、活动与征文评审、换届选举 · 已就绪
            </li>
            <li className="flex items-center gap-2">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-bamboo" />
              在线支付与对账、退费开票、短信、Webhook、开放 API · 已就绪（按环境变量启用）
            </li>
            <li className="flex items-center gap-2">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-bamboo" />
              微信小程序为只读基础版；会员登录报名支付等进阶能力后续规划
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
