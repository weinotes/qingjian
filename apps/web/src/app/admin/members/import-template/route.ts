/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { can, serializeCsv } from "@qingjian/core";

import { getRolesForUser, getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const HEADER = [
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
];

export async function GET() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return new Response("Unauthorized", { status: 401 });
  const roles = await getRolesForUser(sessionUser.id);
  if (!can(roles, "members.edit")) return new Response("Forbidden", { status: 403 });

  const example = [
    "",
    "张三（示例，请替换或删除本行）",
    "普通会员",
    "有效",
    "示例单位",
    "理事",
    "诗词研究",
    "zhangsan@example.org",
    "13800000000",
    "2026-01-01",
    "2026-12-31",
    "2026-01-01",
    "示例行：会员编号留空表示新建，填写已有编号表示更新",
  ];

  return new Response(serializeCsv([HEADER, example]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="qingjian-members-template.csv"',
    },
  });
}
