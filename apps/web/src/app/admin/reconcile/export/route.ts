/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { can, desc, paymentReconcileRun, serializeCsv } from "@qingjian/core";

import { getDb } from "@/lib/db";
import { getRolesForUser, getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

function formatTime(date: Date | null): string {
  return date ? date.toISOString() : "";
}

export async function GET() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return new Response("Unauthorized", { status: 401 });
  const roles = await getRolesForUser(sessionUser.id);
  if (!can(roles, "orders.view")) return new Response("Forbidden", { status: 403 });

  const runs = await getDb()
    .select()
    .from(paymentReconcileRun)
    .orderBy(desc(paymentReconcileRun.startedAt))
    .limit(100);

  const rows: string[][] = [
    ["开始时间", "结束时间", "检查数", "补单数", "关闭数", "异常数", "异常明细", "备注"],
  ];
  for (const run of runs) {
    const detail = run.mismatches
      .map((item) => [item.orderNo, item.channel, item.reason].filter(Boolean).join(" "))
      .join("；");
    rows.push([
      formatTime(run.startedAt),
      formatTime(run.finishedAt),
      String(run.checked),
      String(run.recovered),
      String(run.closed),
      String(run.mismatches.length),
      detail,
      run.error ?? "",
    ]);
  }

  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  return new Response(serializeCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="reconcile-${date}.csv"`,
    },
  });
}
