/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  and,
  auditLog,
  can,
  desc,
  eq,
  gte,
  ilike,
  lt,
  or,
  serializeCsv,
  user,
} from "@qingjian/core";

import { nextCalendarDate, parseCalendarDate, shanghaiDayStart } from "@/lib/admin/date-range";
import { getDb } from "@/lib/db";
import { getRolesForUser, getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

const targetTypes = [
  "activity",
  "activity_registration",
  "branch",
  "call_for_papers",
  "category",
  "donation",
  "election",
  "election_candidate",
  "fee_order",
  "media",
  "member",
  "member_type",
  "membership_application",
  "notification_template",
  "page",
  "paper_submission",
  "post",
  "setting",
  "user",
  "webhook_endpoint",
];

export async function GET(request: Request) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return new Response("Unauthorized", { status: 401 });
  const roles = await getRolesForUser(sessionUser.id);
  if (!can(roles, "audit.view")) return new Response("Forbidden", { status: 403 });

  const params = new URL(request.url).searchParams;
  const keyword = (params.get("q") ?? "").trim().slice(0, 100);
  const action = (params.get("action") ?? "").trim().slice(0, 80);
  const targetTypeParam = params.get("targetType") ?? "";
  const targetType = targetTypes.includes(targetTypeParam) ? targetTypeParam : undefined;
  const from = parseCalendarDate(params.get("from") ?? undefined);
  const to = parseCalendarDate(params.get("to") ?? undefined);
  const like = `%${escapeLike(keyword)}%`;

  const where = and(
    keyword
      ? or(
          ilike(user.name, like),
          ilike(user.email, like),
          ilike(auditLog.action, like),
          ilike(auditLog.targetType, like),
          ilike(auditLog.targetId, like),
        )
      : undefined,
    action ? eq(auditLog.action, action) : undefined,
    targetType ? eq(auditLog.targetType, targetType) : undefined,
    from ? gte(auditLog.createdAt, shanghaiDayStart(from)) : undefined,
    to ? lt(auditLog.createdAt, shanghaiDayStart(nextCalendarDate(to))) : undefined,
  );

  const baseQuery = getDb()
    .select({
      log: auditLog,
      actorName: user.name,
      actorEmail: user.email,
    })
    .from(auditLog)
    .leftJoin(user, eq(auditLog.actorId, user.id));
  const rows = await (where ? baseQuery.where(where) : baseQuery)
    .orderBy(desc(auditLog.createdAt))
    .limit(10000);

  const csvRows: string[][] = [
    ["时间", "操作人", "操作人邮箱", "动作代码", "对象类型", "对象 ID", "差异 JSON"],
  ];
  for (const { log, actorName, actorEmail } of rows) {
    csvRows.push([
      log.createdAt.toISOString(),
      actorName ?? "系统",
      actorEmail ?? "",
      log.action,
      log.targetType ?? "",
      log.targetId ?? "",
      log.diff ? JSON.stringify(log.diff) : "",
    ]);
  }

  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  return new Response(serializeCsv(csvRows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="audit-${date}.csv"`,
    },
  });
}
