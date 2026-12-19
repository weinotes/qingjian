/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  can,
  desc,
  eq,
  feeOrder,
  invoiceRecord,
  member,
  memberType,
  serializeCsv,
} from "@qingjian/core";

import { getDb } from "@/lib/db";
import { getRolesForUser, getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const invoiceStatusLabels: Record<string, string> = {
  not_required: "无需开票",
  pending: "待开票",
  issued: "已开票",
};

function formatYuan(fen: number): string {
  return (fen / 100).toFixed(2);
}

function formatDate(date: Date | null): string {
  return date ? date.toISOString() : "";
}

export async function GET() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return new Response("Unauthorized", { status: 401 });
  const roles = await getRolesForUser(sessionUser.id);
  if (!can(roles, "invoices.manage")) return new Response("Forbidden", { status: 403 });

  const rows = await getDb()
    .select({
      invoice: invoiceRecord,
      orderNo: feeOrder.orderNo,
      amount: feeOrder.amount,
      memberNo: member.memberNo,
      memberName: member.name,
      typeName: memberType.name,
    })
    .from(invoiceRecord)
    .innerJoin(feeOrder, eq(invoiceRecord.orderId, feeOrder.id))
    .leftJoin(member, eq(feeOrder.memberId, member.id))
    .leftJoin(memberType, eq(feeOrder.memberTypeId, memberType.id))
    .orderBy(desc(invoiceRecord.updatedAt));

  const csvRows: string[][] = [
    [
      "订单号",
      "会员编号",
      "会员姓名",
      "会员类型",
      "订单金额（元）",
      "开票状态",
      "发票抬头",
      "税号",
      "发票号",
      "开具时间",
      "备注",
      "最近更新",
    ],
  ];
  for (const row of rows) {
    csvRows.push([
      row.orderNo,
      row.memberNo ?? "",
      row.memberName ?? "",
      row.typeName ?? "",
      formatYuan(row.amount),
      invoiceStatusLabels[row.invoice.status] ?? row.invoice.status,
      row.invoice.title,
      row.invoice.taxNo ?? "",
      row.invoice.invoiceNo ?? "",
      formatDate(row.invoice.issuedAt),
      row.invoice.remark ?? "",
      formatDate(row.invoice.updatedAt),
    ]);
  }

  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  return new Response(serializeCsv(csvRows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="invoices-${date}.csv"`,
    },
  });
}
