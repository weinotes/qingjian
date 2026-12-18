"use server";

import { revalidatePath } from "next/cache";

import {
  eq,
  member,
  memberType,
  parseCsv,
  type MemberStatus,
} from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export interface MemberImportState {
  error: string | null;
  imported: number;
  skipped: number;
  messages: string[];
  fileName: string | null;
}

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_ROWS = 2000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const STATUS_MAP: Record<string, MemberStatus> = {
  有效: "active",
  已过期: "expired",
  已暂停: "suspended",
  已退会: "resigned",
  active: "active",
  expired: "expired",
  suspended: "suspended",
  resigned: "resigned",
};

function emptyResult(error: string): MemberImportState {
  return { error, imported: 0, skipped: 0, messages: [], fileName: null };
}

function nullable(value: string): string | null {
  return value.length > 0 ? value : null;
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
  if (rows.length < 2) {
    return emptyResult("CSV 至少需要表头和一行数据，请使用会员档案导出的 CSV 作为模板。");
  }
  if (rows.length > MAX_ROWS + 1) {
    return emptyResult(`单次最多导入 ${MAX_ROWS} 行，请拆分后再导入。`);
  }

  const headers = (rows[0] ?? []).map((item) => item.trim());
  const indexOf = (name: string) => headers.indexOf(name);
  const memberNoIndex = indexOf("会员编号");
  if (memberNoIndex < 0) {
    return emptyResult("CSV 缺少「会员编号」列，请使用会员档案导出的 CSV 作为模板。");
  }

  const columns = {
    name: indexOf("姓名"),
    type: indexOf("会员类型"),
    status: indexOf("状态"),
    organization: indexOf("工作单位"),
    title: indexOf("职务"),
    researchField: indexOf("研究领域"),
    email: indexOf("邮箱"),
    phone: indexOf("电话"),
    validFrom: indexOf("生效日期"),
    validUntil: indexOf("有效期至"),
    joinedAt: indexOf("入会日期"),
    remark: indexOf("备注"),
  };

  const db = getDb();
  const [types, existingMembers] = await Promise.all([
    db.select().from(memberType),
    db.select({ id: member.id, memberNo: member.memberNo }).from(member),
  ]);

  const typeByName = new Map(types.map((item) => [item.name.trim(), item.id]));
  const typeByCode = new Map(types.map((item) => [item.code.trim().toLowerCase(), item.id]));
  const idByMemberNo = new Map(
    existingMembers
      .filter((item) => item.memberNo)
      .map((item) => [item.memberNo as string, item.id]),
  );

  let imported = 0;
  let skipped = 0;
  const messages: string[] = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r] ?? [];
    const lineNo = r + 1;
    const cell = (index: number) => (index >= 0 ? (row[index] ?? "").trim() : "");

    const memberNo = cell(memberNoIndex);
    if (!memberNo) {
      skipped++;
      messages.push(`第 ${lineNo} 行：缺少会员编号，已跳过`);
      continue;
    }
    const memberId = idByMemberNo.get(memberNo);
    if (!memberId) {
      skipped++;
      messages.push(`第 ${lineNo} 行：未找到会员编号 ${memberNo}（新增会员请通过入会申请或注册账号），已跳过`);
      continue;
    }

    const updates: Partial<typeof member.$inferInsert> = {};
    let rowError: string | null = null;

    if (columns.name >= 0) {
      const value = cell(columns.name);
      if (!value) rowError = "姓名不能为空";
      else if (value.length > 100) rowError = "姓名过长";
      else updates.name = value;
    }
    if (!rowError && columns.type >= 0) {
      const value = cell(columns.type);
      if (value) {
        const typeId =
          typeByName.get(value) ?? typeByCode.get(value.toLowerCase());
        if (!typeId) rowError = `未知会员类型「${value}」`;
        else updates.memberTypeId = typeId;
      }
    }
    if (!rowError && columns.status >= 0) {
      const value = cell(columns.status);
      if (value) {
        const status = STATUS_MAP[value] ?? STATUS_MAP[value.toLowerCase()];
        if (!status) rowError = `未知状态「${value}」`;
        else updates.status = status;
      }
    }
    if (!rowError && columns.email >= 0) {
      const value = cell(columns.email);
      if (value && !EMAIL_RE.test(value)) rowError = "邮箱格式不正确";
      else updates.email = nullable(value);
    }
    if (!rowError && columns.validFrom >= 0) {
      const value = cell(columns.validFrom);
      if (value && !DATE_RE.test(value)) rowError = "生效日期应为 YYYY-MM-DD";
      else updates.validFrom = nullable(value);
    }
    if (!rowError && columns.validUntil >= 0) {
      const value = cell(columns.validUntil);
      if (value && !DATE_RE.test(value)) rowError = "有效期至应为 YYYY-MM-DD";
      else updates.validUntil = nullable(value);
    }
    if (!rowError && columns.joinedAt >= 0) {
      const value = cell(columns.joinedAt);
      if (value && !DATE_RE.test(value)) rowError = "入会日期应为 YYYY-MM-DD";
      else updates.joinedAt = nullable(value);
    }
    if (!rowError && columns.organization >= 0) {
      const value = cell(columns.organization);
      if (value.length > 200) rowError = "工作单位过长";
      else updates.organization = nullable(value);
    }
    if (!rowError && columns.title >= 0) {
      const value = cell(columns.title);
      if (value.length > 100) rowError = "职务过长";
      else updates.title = nullable(value);
    }
    if (!rowError && columns.researchField >= 0) {
      const value = cell(columns.researchField);
      if (value.length > 200) rowError = "研究领域过长";
      else updates.researchField = nullable(value);
    }
    if (!rowError && columns.phone >= 0) {
      const value = cell(columns.phone);
      if (value.length > 30) rowError = "电话过长";
      else updates.phone = nullable(value);
    }
    if (!rowError && columns.remark >= 0) {
      const value = cell(columns.remark);
      if (value.length > 500) rowError = "备注过长";
      else updates.remark = nullable(value);
    }

    if (rowError) {
      skipped++;
      messages.push(`第 ${lineNo} 行（${memberNo}）：${rowError}，已跳过`);
      continue;
    }

    try {
      updates.updatedAt = new Date();
      await db.update(member).set(updates).where(eq(member.id, memberId));
      imported++;
    } catch (error) {
      console.error("Import member row failed", lineNo, error);
      skipped++;
      messages.push(`第 ${lineNo} 行（${memberNo}）：保存失败，已跳过`);
    }
  }

  await writeAudit({
    actorId: session.user.id,
    action: "member.import",
    targetType: "member",
    targetId: "csv",
    diff: { fileName: file.name, imported, skipped },
  });

  revalidatePath("/admin/members");
  revalidatePath("/member");

  return {
    error: imported === 0 && skipped > 0 ? "没有成功导入任何行，请查看下方错误提示。" : null,
    imported,
    skipped,
    messages: messages.slice(0, 20),
    fileName: file.name,
  };
}
