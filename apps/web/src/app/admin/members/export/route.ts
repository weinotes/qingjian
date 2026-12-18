import { asc, desc, eq, ilike, member, memberType, or } from "@qingjian/core";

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

function csvCell(value: string | number | null | undefined): string {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return new Response("Unauthorized", { status: 401 });
  const roles = await getRolesForUser(sessionUser.id);
  if (!can(roles, "members.export")) {
    return new Response("Forbidden", { status: 403 });
  }

  const keyword = (new URL(request.url).searchParams.get("q") ?? "").trim();
  const baseQuery = getDb()
    .select({
      memberNo: member.memberNo,
      name: member.name,
      typeName: memberType.name,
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
    .leftJoin(memberType, eq(member.memberTypeId, memberType.id));

  const rows = keyword
    ? await baseQuery
        .where(
          or(
            ilike(member.name, `%${keyword}%`),
            ilike(member.organization, `%${keyword}%`),
            ilike(member.memberNo, `%${keyword}%`),
            ilike(member.email, `%${keyword}%`),
            ilike(member.phone, `%${keyword}%`),
          ),
        )
        .orderBy(desc(member.createdAt))
        .limit(10000)
    : await baseQuery.orderBy(asc(member.memberNo), desc(member.createdAt)).limit(10000);

  const header = [
    "会员编号",
    "姓名",
    "会员类型",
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
  ];
  const lines = [header.map(csvCell).join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.memberNo ?? "",
        row.name,
        row.typeName ?? "",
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
      ]
        .map(csvCell)
        .join(","),
    );
  }

  const csv = `\uFEFF${lines.join("\r\n")}\r\n`;
  const date = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="members-${date}.csv"`,
    },
  });
}
