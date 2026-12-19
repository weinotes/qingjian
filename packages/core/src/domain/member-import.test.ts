/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { planMemberImport, type MemberImportContext } from "./member-import";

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

function context(overrides: Partial<MemberImportContext> = {}): MemberImportContext {
  return {
    types: [
      { id: "t-standard", name: "普通会员", code: "standard" },
      { id: "t-student", name: "学生会员", code: "student" },
    ],
    members: [
      {
        id: "m-1",
        memberNo: "QJ-2026-0001",
        name: "张三",
        phone: "13800000001",
        email: "zhangsan@example.org",
      },
    ],
    users: [
      { id: "u-1", email: "lisi@example.org", hasMemberRecord: false },
      { id: "u-2", email: "zhangsan@example.org", hasMemberRecord: true },
    ],
    ...overrides,
  };
}

function row(values: Partial<Record<(typeof HEADER)[number], string>>): string[] {
  return HEADER.map((column) => values[column] ?? "");
}

describe("member CSV import planning", () => {
  it("updates archives matched by member number", () => {
    const plan = planMemberImport(
      [HEADER, row({ 会员编号: "QJ-2026-0001", 姓名: "张三", 备注: "理事会换届留任" })],
      context(),
    );
    expect(plan.fatal).toBeNull();
    expect(plan.updates).toBe(1);
    expect(plan.actions[0]).toMatchObject({
      kind: "update",
      memberId: "m-1",
      patch: { name: "张三", remark: "理事会换届留任" },
    });
  });

  it("creates legacy members without an account and links a matching account", () => {
    const plan = planMemberImport(
      [
        HEADER,
        row({
          姓名: "王五",
          会员类型: "普通会员",
          工作单位: "某大学",
          有效期至: "2027-12-31",
        }),
        row({ 姓名: "李四", 会员类型: "student", 邮箱: "lisi@example.org" }),
      ],
      context(),
    );
    expect(plan.creates).toBe(2);
    const created = plan.actions.filter((action) => action.kind === "create");
    expect(created[0]).toMatchObject({
      memberNo: null,
      linkUserId: null,
      values: { name: "王五", memberTypeId: "t-standard", status: "active", validUntil: "2027-12-31" },
    });
    expect(created[1]).toMatchObject({ linkUserId: "u-1", values: { memberTypeId: "t-student" } });
  });

  it("skips rows that duplicate an existing member by phone or email", () => {
    const plan = planMemberImport(
      [
        HEADER,
        row({ 姓名: "张三（重复）", 会员类型: "普通会员", 电话: "13800000001" }),
        row({ 姓名: "张三（邮箱）", 会员类型: "普通会员", 邮箱: "ZHANGSAN@example.org" }),
      ],
      context(),
    );
    expect(plan.creates).toBe(0);
    expect(plan.skipped).toBe(2);
    expect(plan.messages[0]).toContain("电话与已有会员「张三」重复");
    expect(plan.messages[1]).toContain("邮箱与已有会员「张三」重复");
  });

  it("rejects unknown types, malformed dates and creates without a type", () => {
    const plan = planMemberImport(
      [
        HEADER,
        row({ 姓名: "赵六", 会员类型: "荣誉会员" }),
        row({ 姓名: "孙七", 会员类型: "普通会员", 入会日期: "2026/12/01" }),
        row({ 姓名: "周八", 有效期至: "2027-01-01" }),
      ],
      context(),
    );
    expect(plan.actions).toHaveLength(0);
    expect(plan.messages).toEqual([
      "第 2 行：未知会员类型「荣誉会员」，已跳过",
      "第 3 行：入会日期应为 YYYY-MM-DD，已跳过",
      "第 4 行：新建会员需要填写可识别的「会员类型」，已跳过",
    ]);
  });

  it("flags duplicate member numbers inside the same file", () => {
    const plan = planMemberImport(
      [
        HEADER,
        row({ 会员编号: "QJ-2026-9001", 姓名: "吴九", 会员类型: "普通会员" }),
        row({ 会员编号: "QJ-2026-9001", 姓名: "吴九副本", 会员类型: "普通会员" }),
      ],
      context(),
    );
    expect(plan.creates).toBe(1);
    expect(plan.skipped).toBe(1);
    expect(plan.messages[0]).toContain("与第 2 行重复");
  });

  it("requires a name column and refuses oversized files", () => {
    expect(planMemberImport([["编号", "备注"], ["QJ-1", ""]], context()).fatal).toContain("姓名");
    const big = Array.from({ length: 2001 }, () => row({ 姓名: "张三", 会员类型: "普通会员" }));
    expect(planMemberImport([HEADER, ...big], context()).fatal).toContain("拆分");
  });
});
