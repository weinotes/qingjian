/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { desc, eq, feeOrder, member, memberType } from "@qingjian/core";

import { createRenewalOrderAction } from "@/lib/member/order-actions";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "会费订单 · 青简会员中心" };

const statusLabels: Record<string, string> = {
  pending: "待支付",
  paid: "已支付",
  closed: "已关闭",
  cancelled: "已取消",
  refunded: "已退款",
};

function formatYuan(fen: number): string {
  return (fen / 100).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default async function MemberOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const { error } = await searchParams;
  const db = getDb();

  const memberRows = await db.select().from(member).where(eq(member.userId, user.id));
  const record = memberRows[0];
  if (!record) redirect("/member");

  const orders = await db
    .select({
      id: feeOrder.id,
      orderNo: feeOrder.orderNo,
      amount: feeOrder.amount,
      status: feeOrder.status,
      purpose: feeOrder.purpose,
      periodStart: feeOrder.periodStart,
      periodEnd: feeOrder.periodEnd,
      createdAt: feeOrder.createdAt,
      typeName: memberType.name,
    })
    .from(feeOrder)
    .leftJoin(memberType, eq(feeOrder.memberTypeId, memberType.id))
    .where(eq(feeOrder.userId, user.id))
    .orderBy(desc(feeOrder.createdAt));

  const hasPending = orders.some(
    (o) => o.status === "pending" && (o.purpose === "admission" || o.purpose === "renewal"),
  );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-cn text-2xl font-bold">会费订单</h1>
          <p className="mt-1 text-sm text-ink/60">
            {record.validUntil ? `当前有效期至 ${record.validUntil}` : "当前尚未缴纳会费"}
          </p>
        </div>
        {!hasPending ? (
          <form action={createRenewalOrderAction}>
            <button
              type="submit"
              className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
            >
              {record.validUntil ? "续费 / 生成订单" : "缴纳会费 / 生成订单"}
            </button>
          </form>
        ) : null}
      </div>

      {error === "type_missing" ? (
        <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar">
          当前会员类型信息缺失，请联系秘书处。
        </p>
      ) : null}
      {error === "membership_inactive" ? (
        <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar">
          当前会员状态为已暂停或已退会，暂不支持在线续费。如有疑问请联系秘书处。
        </p>
      ) : null}

      {orders.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
          还没有会费订单。点击右上角按钮生成订单。
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {orders.map((order) => (
            <li key={order.id}>
              <Link
                href={`/member/orders/${order.id}`}
                className="flex flex-col gap-2 rounded-2xl border border-ink/10 bg-white/60 p-4 transition-shadow hover:shadow-md hover:shadow-ink/5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">¥ {formatYuan(order.amount)}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        order.status === "paid"
                          ? "bg-bamboo/15 text-bamboo"
                          : order.status === "pending"
                            ? "bg-cinnabar/15 text-cinnabar"
                            : "bg-ink/10 text-ink/55"
                      }`}
                    >
                      {statusLabels[order.status] ?? order.status}
                    </span>
                    <span className="text-xs text-ink/55">{order.typeName ?? "会员"}</span>
                  </div>
                  <p className="mt-1 text-xs text-ink/55">
                    订单号 {order.orderNo}
                    {order.periodStart && order.periodEnd
                      ? ` · 有效期 ${order.periodStart} 至 ${order.periodEnd}`
                      : ""}
                  </p>
                </div>
                <span className="text-xs text-bamboo">查看详情 →</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
