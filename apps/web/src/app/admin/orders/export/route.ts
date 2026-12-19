/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  can,
  desc,
  eq,
  feeOrder,
  inArray,
  member,
  memberType,
  payment,
  serializeCsv,
  user,
} from "@qingjian/core";

import { getDb } from "@/lib/db";
import {
  buildOrderWhere,
  parseOrderFilters,
  selectPreferredPayment,
} from "@/lib/admin/order-utils";
import { getRolesForUser, getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const statusLabels: Record<string, string> = {
  pending: "待支付/待核销",
  paid: "已支付",
  closed: "已关闭",
  cancelled: "已取消",
  refunded: "已退款",
};

const purposeLabels: Record<string, string> = {
  admission: "入会费",
  renewal: "续费",
  event: "活动费",
};

const channelLabels: Record<string, string> = {
  bank_transfer: "对公转账",
  manual: "人工核销",
  wechat: "微信支付",
  alipay: "支付宝",
};

const paymentStatusLabels: Record<string, string> = {
  created: "已提交/待处理",
  paid: "已支付",
  failed: "失败",
  closed: "已关闭",
  refunded: "已退款",
};

function formatYuan(fen: number): string {
  return (fen / 100).toFixed(2);
}

function formatDate(date: Date | null): string {
  return date ? date.toISOString() : "";
}

export async function GET(request: Request) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return new Response("Unauthorized", { status: 401 });
  const roles = await getRolesForUser(sessionUser.id);
  if (!can(roles, "orders.view")) return new Response("Forbidden", { status: 403 });

  const params = new URL(request.url).searchParams;
  const filters = parseOrderFilters({
    q: params.get("q") ?? undefined,
    status: params.get("status") ?? undefined,
    channel: params.get("channel") ?? undefined,
    from: params.get("from") ?? undefined,
    to: params.get("to") ?? undefined,
  });
  const where = buildOrderWhere(filters);
  const db = getDb();
  const baseQuery = db
    .select({
      order: feeOrder,
      memberName: member.name,
      memberNo: member.memberNo,
      typeName: memberType.name,
      userEmail: user.email,
    })
    .from(feeOrder)
    .leftJoin(member, eq(feeOrder.memberId, member.id))
    .leftJoin(memberType, eq(feeOrder.memberTypeId, memberType.id))
    .leftJoin(user, eq(feeOrder.userId, user.id));
  const orders = await (where ? baseQuery.where(where) : baseQuery)
    .orderBy(desc(feeOrder.createdAt))
    .limit(10000);

  const orderIds = orders.map(({ order }) => order.id);
  const payments = orderIds.length
    ? await db
        .select({
          orderId: payment.orderId,
          channel: payment.channel,
          status: payment.status,
          payerNote: payment.payerNote,
          updatedAt: payment.updatedAt,
        })
        .from(payment)
        .where(inArray(payment.orderId, orderIds))
    : [];
  const paymentByOrder = new Map<string, (typeof payments)[number]>();
  for (const row of payments) {
    paymentByOrder.set(row.orderId, selectPreferredPayment(paymentByOrder.get(row.orderId), row));
  }

  const rows = [
    [
      "订单号",
      "会员编号",
      "会员姓名",
      "会员类型",
      "账号邮箱",
      "用途",
      "金额（元）",
      "订单状态",
      "支付渠道",
      "支付状态",
      "付款备注",
      "覆盖开始",
      "覆盖结束",
      "创建时间",
      "支付时间",
    ],
  ];

  for (const { order, memberName, memberNo, typeName, userEmail } of orders) {
    const latestPayment = paymentByOrder.get(order.id);
    rows.push([
      order.orderNo,
      memberNo ?? "",
      memberName ?? "",
      typeName ?? "",
      userEmail ?? "",
      purposeLabels[order.purpose] ?? order.purpose,
      formatYuan(order.amount),
      statusLabels[order.status] ?? order.status,
      latestPayment ? (channelLabels[latestPayment.channel] ?? latestPayment.channel) : "",
      latestPayment ? (paymentStatusLabels[latestPayment.status] ?? latestPayment.status) : "",
      latestPayment?.payerNote ?? "",
      order.periodStart ?? "",
      order.periodEnd ?? "",
      formatDate(order.createdAt),
      formatDate(order.paidAt),
    ]);
  }

  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  return new Response(serializeCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="orders-${date}.csv"`,
    },
  });
}
