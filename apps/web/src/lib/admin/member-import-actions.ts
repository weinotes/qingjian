/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";

import {
  eq,
  member,
  memberType,
  nextMemberNo,
  parseCsv,
  planMemberImport,
  sql,
  user,
} from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export interface MemberImportState {
  error: string | null;
  updated: number;
  created: number;
  linked: number;
  unlinked: number;
  skipped: number;
  messages: string[];
  fileName: string | null;
}

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_REPORT_MESSAGES = 50;

function emptyResult(error: string): MemberImportState {
  return {
    error,
    updated: 0,
    created: 0,
    linked: 0,
    unlinked: 0,
    skipped: 0,
    messages: [],
    fileName: null,
  };
}

function todayShanghai(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
}

export async function importMembersCsv(
  _previous: MemberImportState,
  formData: FormData,
): Promise<MemberImportState> {
  const session = await requireAdmin("members.edit");
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return emptyResult("请选择要导入的 CSV 文件。");
  }
  if (file.size > MAX_FILE_BYTES) {
    return emptyResult("CSV 文件不能超过 2 MB。");
  }

  const rows = parseCsv(await file.text());
  const db = getDb();
  const [types, memberRows, userRows] = await Promise.all([
    db
      .select({ id: memberType.id, name: memberType.name, code: memberType.code })
      .from(memberType),
    db
      .select({
        id: member.id,
        memberNo: member.memberNo,
        name: member.name,
        phone: member.phone,
        email: member.email,
      })
      .from(member),
    db
      .select({
        id: user.id,
        email: user.email,
        hasMemberRecord: sql<boolean>`${member.id} is not null`,
      })
      .from(user)
      .leftJoin(member, eq(member.userId, user.id)),
  ]);

  const plan = planMemberImport(rows, { types, members: memberRows, users: userRows });
  if (plan.fatal) return emptyResult(plan.fatal);

  const year = Number(todayShanghai().slice(0, 4));
  const knownNumbers = memberRows.map((item) => item.memberNo);
  const messages = [...plan.messages];
  let updated = 0;
  let created = 0;
  let linked = 0;
  let unlinked = 0;
  let skipped = plan.skipped;

  for (const action of plan.actions) {
    try {
      if (action.kind === "update") {
        await db
          .update(member)
          .set({ ...action.patch, updatedAt: new Date() })
          .where(eq(member.id, action.memberId));
        updated++;
        continue;
      }

      const memberNo = action.memberNo ?? nextMemberNo(knownNumbers, year);
      const values = action.values;
      await db.insert(member).values({
        id: randomUUID(),
        userId: action.linkUserId,
        memberNo,
        memberTypeId: values.memberTypeId,
        name: values.name,
        organization: values.organization ?? null,
        title: values.title ?? null,
        researchField: values.researchField ?? null,
        email: values.email ?? null,
        phone: values.phone ?? null,
        status: values.status,
        validFrom: values.validFrom ?? null,
        validUntil: values.validUntil ?? null,
        joinedAt: values.joinedAt ?? todayShanghai(),
        remark: values.remark ?? null,
      });
      knownNumbers.push(memberNo);
      created++;
      if (action.linkUserId) linked++;
      else unlinked++;
    } catch (error) {
      console.error("Import member row failed", action.lineNo, error);
      skipped++;
      messages.push(`第 ${action.lineNo} 行：保存失败，已跳过`);
    }
  }

  await writeAudit({
    actorId: session.user.id,
    action: "member.import",
    targetType: "member",
    targetId: "csv",
    diff: { fileName: file.name, updated, created, skipped, linked, unlinked },
  });

  revalidatePath("/admin/members");
  revalidatePath("/member");

  if (messages.length > MAX_REPORT_MESSAGES) {
    messages.length = MAX_REPORT_MESSAGES;
    messages.push(`……其余跳过原因已省略，共 ${plan.skipped} 行未导入。`);
  }

  return {
    error:
      updated + created === 0
        ? "没有成功导入任何行，请查看下方校验报告。"
        : null,
    updated,
    created,
    linked,
    unlinked,
    skipped,
    messages,
    fileName: file.name,
  };
}
