/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { asc, branch, desc, eq, ilike, member, memberType, or, serializeCsv } from "@qingjian/core";

import { getDb } from "@/lib/db";
import { can } from "@qingjian/core";
import { getRolesForUser, getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const statusLabels: Record<string, string> = {
  active: "有效",
  expired: "已过期",
  suspended: "已暂停",
  resigned: "已退会",
};

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function GET(request: Request) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return new Response("Unauthorized", { status: 401 });
  const roles = await getRolesForUser(sessionUser.id);
  if (!can(roles, "members.export")) {
    return new Response("Forbidden", { status: 403 });
  }

  const keyword = (new URL(request.url).searchParams.get("q") ?? "").trim();
  const like = `%${escapeLike(keyword)}%`;
  const baseQuery = getDb()
    .select({
      memberNo: member.memberNo,
      name: member.name,
      typeName: memberType.name,
      branchName: branch.name,
      status: member.status,
      organization: member.organization,
      title: member.title,
      researchField: member.researchField,
      email: member.email,
      phone: member.phone,
      validFrom: member.validFrom,
      validUntil: member.validUntil,
      joinedAt: member.joinedAt,
      remark: member.remark,
      createdAt: member.createdAt,
    })
    .from(member)
    .leftJoin(memberType, eq(member.memberTypeId, memberType.id))
    .leftJoin(branch, eq(member.branchId, branch.id));

  const rows = keyword
    ? await baseQuery
        .where(
          or(
            ilike(member.name, like),
            ilike(member.organization, like),
            ilike(member.memberNo, like),
            ilike(member.email, like),
            ilike(member.phone, like),
          ),
        )
        .orderBy(desc(member.createdAt))
        .limit(10000)
    : await baseQuery.orderBy(asc(member.memberNo), desc(member.createdAt)).limit(10000);

  const rowsToExport = [
    [
      "会员编号",
      "姓名",
      "会员类型",
      "所属分支机构",
      "状态",
      "工作单位",
      "职务",
      "研究领域",
      "邮箱",
      "电话",
      "生效日期",
      "有效期至",
      "入会日期",
      "备注",
      "创建时间",
    ],
  ];
  for (const row of rows) {
    rowsToExport.push([
      row.memberNo ?? "",
      row.name,
      row.typeName ?? "",
      row.branchName ?? "",
      statusLabels[row.status] ?? row.status,
      row.organization ?? "",
      row.title ?? "",
      row.researchField ?? "",
      row.email ?? "",
      row.phone ?? "",
      row.validFrom ?? "",
      row.validUntil ?? "",
      row.joinedAt ?? "",
      row.remark ?? "",
      row.createdAt.toISOString(),
    ]);
  }

  const date = new Date().toISOString().slice(0, 10);
  return new Response(serializeCsv(rowsToExport), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="members-${date}.csv"`,
    },
  });
}
