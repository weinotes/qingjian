/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { MemberStatus } from "./types";

export interface MemberImportTypeRow {
  id: string;
  name: string;
  code: string;
}

export interface MemberImportMemberRow {
  id: string;
  memberNo: string | null;
  name: string;
  phone: string | null;
  email: string | null;
}

export interface MemberImportUserRow {
  id: string;
  email: string;
  hasMemberRecord: boolean;
}

export interface MemberImportContext {
  types: readonly MemberImportTypeRow[];
  members: readonly MemberImportMemberRow[];
  users: readonly MemberImportUserRow[];
}

export interface MemberArchivePatch {
  name?: string;
  memberTypeId?: string;
  status?: MemberStatus;
  organization?: string | null;
  title?: string | null;
  researchField?: string | null;
  email?: string | null;
  phone?: string | null;
  validFrom?: string | null;
  validUntil?: string | null;
  joinedAt?: string | null;
  remark?: string | null;
}

export interface MemberCreateValues extends MemberArchivePatch {
  memberTypeId: string;
  name: string;
  status: MemberStatus;
}

export type MemberImportAction =
  | { kind: "update"; lineNo: number; memberId: string; memberNo: string; patch: MemberArchivePatch }
  | {
      kind: "create";
      lineNo: number;
      memberNo: string | null;
      linkUserId: string | null;
      values: MemberCreateValues;
    };

export interface MemberImportPlan {
  fatal: string | null;
  actions: MemberImportAction[];
  updates: number;
  creates: number;
  skipped: number;
  messages: string[];
}

export const MEMBER_IMPORT_LIMITS = { maxRows: 2000 } as const;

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

const COLUMNS = [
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
] as const;

export type MemberImportColumn = (typeof COLUMNS)[number];

function emptyPlan(fatal: string): MemberImportPlan {
  return { fatal, actions: [], updates: 0, creates: 0, skipped: 0, messages: [] };
}

/**
 * Turns a roster CSV into update / create / skip decisions without touching the
 * database, so import semantics stay unit-testable.
 */
export function planMemberImport(
  rows: readonly (readonly string[])[],
  context: MemberImportContext,
): MemberImportPlan {
  if (rows.length < 2) {
    return emptyPlan("CSV 至少需要表头和一行数据。");
  }
  const dataRows = rows.slice(1);
  if (dataRows.length > MEMBER_IMPORT_LIMITS.maxRows) {
    return emptyPlan(
      `单次最多导入 ${MEMBER_IMPORT_LIMITS.maxRows} 行，请拆分后再导入。`,
    );
  }

  const headers = (rows[0] ?? []).map((item) => item.trim());
  const indexOf = new Map<MemberImportColumn, number>();
  for (const column of COLUMNS) {
    const position = headers.indexOf(column);
    if (position >= 0) indexOf.set(column, position);
  }
  if (!indexOf.has("姓名")) {
    return emptyPlan("CSV 缺少「姓名」列，请使用会员档案导出的 CSV 作为模板。");
  }

  const typeByName = new Map(context.types.map((item) => [item.name.trim(), item.id]));
  const typeByCode = new Map(context.types.map((item) => [item.code.trim().toLowerCase(), item.id]));
  const memberByNo = new Map(
    context.members
      .filter((item) => item.memberNo)
      .map((item) => [item.memberNo as string, item]),
  );
  const memberKeyIndex = new Map<string, string>();
  for (const item of context.members) {
    if (item.phone) memberKeyIndex.set(`phone:${item.phone}`, item.name);
    if (item.email) memberKeyIndex.set(`email:${item.email.toLowerCase()}`, item.name);
  }
  const linkableUserByEmail = new Map<string, string>();
  for (const item of context.users) {
    const email = item.email.trim().toLowerCase();
    if (!email || item.hasMemberRecord) continue;
    if (linkableUserByEmail.has(email)) {
      linkableUserByEmail.set(email, "");
    } else {
      linkableUserByEmail.set(email, item.id);
    }
  }

  const actions: MemberImportAction[] = [];
  const messages: string[] = [];
  const pendingNos = new Map<string, number>();
  let updates = 0;
  let creates = 0;
  let skipped = 0;

  for (let index = 0; index < dataRows.length; index++) {
    const cells = dataRows[index] ?? [];
    const lineNo = index + 2;
    const cell = (column: MemberImportColumn) => {
      const position = indexOf.get(column);
      return position === undefined ? "" : (cells[position] ?? "").trim();
    };
    const skip = (reason: string) => {
      skipped++;
      messages.push(`第 ${lineNo} 行：${reason}，已跳过`);
    };

    const memberNo = cell("会员编号");
    const name = cell("姓名");
    if (!name) {
      skip("姓名不能为空");
      continue;
    }
    if (name.length > 100) {
      skip("姓名过长");
      continue;
    }

    const matchedByNo = memberNo ? memberByNo.get(memberNo) : undefined;
    const pendingOwner = memberNo ? pendingNos.get(memberNo) : undefined;
    if (pendingOwner) {
      skip(`会员编号 ${memberNo} 与第 ${pendingOwner} 行重复`);
      continue;
    }
    const phone = cell("电话");
    const email = cell("邮箱");
    const duplicateKey = phone
      ? `phone:${phone}`
      : email
        ? `email:${email.toLowerCase()}`
        : null;
    const duplicateOwner =
      !matchedByNo && duplicateKey ? memberKeyIndex.get(duplicateKey) : undefined;
    if (!matchedByNo && duplicateOwner) {
      skip(
        `${phone ? "电话" : "邮箱"}与已有会员「${duplicateOwner}」重复${memberNo ? `（编号 ${memberNo}）` : ""}`,
      );
      continue;
    }

    const typeValue = cell("会员类型");
    let memberTypeId: string | undefined;
    if (typeValue) {
      memberTypeId = typeByName.get(typeValue) ?? typeByCode.get(typeValue.toLowerCase());
      if (!memberTypeId) {
        skip(`未知会员类型「${typeValue}」`);
        continue;
      }
    }

    let status: MemberStatus | undefined;
    const statusValue = cell("状态");
    if (statusValue) {
      status = STATUS_MAP[statusValue] ?? STATUS_MAP[statusValue.toLowerCase()];
      if (!status) {
        skip(`未知状态「${statusValue}」`);
        continue;
      }
    }
    if (!status && !matchedByNo) status = "active";

    if (email && !EMAIL_RE.test(email)) {
      skip("邮箱格式不正确");
      continue;
    }
    const dates: Array<[MemberImportColumn, string]> = [
      ["生效日期", cell("生效日期")],
      ["有效期至", cell("有效期至")],
      ["入会日期", cell("入会日期")],
    ];
    let dateError: string | null = null;
    for (const [column, value] of dates) {
      if (value && !DATE_RE.test(value)) {
        dateError = `${column}应为 YYYY-MM-DD`;
        break;
      }
    }
    if (dateError) {
      skip(dateError);
      continue;
    }
    const lengths: Array<[MemberImportColumn, number]> = [
      ["工作单位", 200],
      ["职务", 100],
      ["研究领域", 200],
      ["电话", 30],
      ["备注", 500],
    ];
    let lengthError: string | null = null;
    for (const [column, max] of lengths) {
      if (cell(column).length > max) {
        lengthError = `${column}过长`;
        break;
      }
    }
    if (lengthError) {
      skip(lengthError);
      continue;
    }
    if (!matchedByNo && !memberTypeId) {
      skip("新建会员需要填写可识别的「会员类型」");
      continue;
    }
    const nullable = (value: string) => (value.length > 0 ? value : null);
    const patch: MemberArchivePatch = {
      name,
      ...(memberTypeId ? { memberTypeId } : {}),
      ...(status ? { status } : {}),
      ...(indexOf.has("工作单位") ? { organization: nullable(cell("工作单位")) } : {}),
      ...(indexOf.has("职务") ? { title: nullable(cell("职务")) } : {}),
      ...(indexOf.has("研究领域") ? { researchField: nullable(cell("研究领域")) } : {}),
      ...(indexOf.has("邮箱") ? { email: nullable(email) } : {}),
      ...(indexOf.has("电话") ? { phone: nullable(phone) } : {}),
      ...(indexOf.has("生效日期") ? { validFrom: nullable(cell("生效日期")) } : {}),
      ...(indexOf.has("有效期至") ? { validUntil: nullable(cell("有效期至")) } : {}),
      ...(indexOf.has("入会日期") ? { joinedAt: nullable(cell("入会日期")) } : {}),
      ...(indexOf.has("备注") ? { remark: nullable(cell("备注")) } : {}),
    };

    if (matchedByNo) {
      actions.push({
        kind: "update",
        lineNo,
        memberId: matchedByNo.id,
        memberNo,
        patch,
      });
      updates++;
      continue;
    }

    if (duplicateKey) memberKeyIndex.set(duplicateKey, name);
    if (memberNo) pendingNos.set(memberNo, lineNo);
    const linkCandidate = email ? linkableUserByEmail.get(email.toLowerCase()) : undefined;
    const linkUserId = linkCandidate && linkCandidate.length > 0 ? linkCandidate : null;
    actions.push({
      kind: "create",
      lineNo,
      memberNo: memberNo || null,
      linkUserId,
      values: { ...patch, name, memberTypeId: memberTypeId as string, status: status ?? "active" },
    });
    creates++;
  }

  return { fatal: null, actions, updates, creates, skipped, messages };
}
