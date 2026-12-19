/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import {
  DEFAULT_ACTIVITY_REGISTRATION_FIELDS,
  decideRegistrationStatus,
  formatShanghaiDay,
  getActivityRegistrationFields,
  isRegistrationWindowOpen,
  selectActivitiesStartingOn,
  validateActivityRegistrationData,
  validateActivityRegistrationFields,
} from "./activity";

describe("activity registration rules", () => {
  it("confirms until capacity is reached", () => {
    expect(decideRegistrationStatus({ confirmedCount: 0, capacity: 2, waitlistEnabled: false })).toBe(
      "confirmed",
    );
    expect(decideRegistrationStatus({ confirmedCount: 1, capacity: 2, waitlistEnabled: false })).toBe(
      "confirmed",
    );
  });

  it("waitlists or rejects when full", () => {
    expect(decideRegistrationStatus({ confirmedCount: 2, capacity: 2, waitlistEnabled: true })).toBe(
      "waitlisted",
    );
    expect(decideRegistrationStatus({ confirmedCount: 2, capacity: 2, waitlistEnabled: false })).toBe(
      "full",
    );
  });

  it("treats unlimited capacity as always confirmed", () => {
    expect(
      decideRegistrationStatus({ confirmedCount: 999, capacity: null, waitlistEnabled: false }),
    ).toBe("confirmed");
  });

  it("checks the registration window", () => {
    const now = new Date("2026-12-18T10:00:00+08:00");
    expect(isRegistrationWindowOpen({ status: "published", now })).toBe(true);
    expect(isRegistrationWindowOpen({ status: "draft", now })).toBe(false);
    expect(
      isRegistrationWindowOpen({
        status: "published",
        registrationStartAt: new Date("2026-12-20T00:00:00+08:00"),
        now,
      }),
    ).toBe(false);
    expect(
      isRegistrationWindowOpen({
        status: "published",
        registrationEndAt: new Date("2026-12-01T00:00:00+08:00"),
        now,
      }),
    ).toBe(false);
  });
});

describe("activity start reminders", () => {
  it("formats instants in Asia/Shanghai across the UTC day boundary", () => {
    expect(formatShanghaiDay(new Date("2026-12-20T15:59:59Z"))).toBe("2026-12-20");
    expect(formatShanghaiDay(new Date("2026-12-20T16:00:00Z"))).toBe("2026-12-21");
  });

  it("selects only activities starting on the given Shanghai day", () => {
    const activities = [
      { id: "same-evening", startAt: new Date("2026-12-20T22:00:00+08:00") },
      { id: "early-morning", startAt: new Date("2026-12-21T00:30:00+08:00") },
      { id: "next-day-utc", startAt: new Date("2026-12-20T16:30:00Z") },
      { id: "unscheduled", startAt: null },
    ];
    expect(selectActivitiesStartingOn(activities, "2026-12-21").map((item) => item.id)).toEqual([
      "early-morning",
      "next-day-utc",
    ]);
    expect(selectActivitiesStartingOn(activities, "2026-12-20").map((item) => item.id)).toEqual([
      "same-evening",
    ]);
  });
});

describe("activity registration form schema", () => {
  it("falls back to the standard fields for legacy or invalid schemas", () => {
    expect(getActivityRegistrationFields({})).toEqual([...DEFAULT_ACTIVITY_REGISTRATION_FIELDS]);
    expect(getActivityRegistrationFields({ fields: [{ key: "bad key" }] })).toEqual([
      ...DEFAULT_ACTIVITY_REGISTRATION_FIELDS,
    ]);
  });

  it("normalizes custom fields and select options", () => {
    const result = validateActivityRegistrationFields({
      fields: [
        { key: "name", label: " 姓名 ", type: "text", required: true },
        {
          key: "mealType",
          label: "用餐",
          type: "select",
          required: false,
          options: [" 素食 ", "普通餐", "素食"],
        },
      ],
    });
    expect(result.error).toBeUndefined();
    expect(result.fields).toEqual([
      { key: "name", label: "姓名", type: "text", required: true },
      { key: "mealType", label: "用餐", type: "select", required: false, options: ["素食", "普通餐"] },
    ]);
  });

  it("rejects duplicate or missing required field definitions", () => {
    expect(
      validateActivityRegistrationFields({
        fields: [{ key: "organization", label: "单位", type: "text", required: false }],
      }).error,
    ).toContain("name");
    expect(
      validateActivityRegistrationFields({
        fields: [
          { key: "name", label: "姓名", type: "text", required: true },
          { key: "name", label: "别名", type: "text", required: false },
        ],
      }).error,
    ).toContain("重复");
  });

  it("validates registration values by configured field type", () => {
    const fields = [
      { key: "name", label: "姓名", type: "text" as const, required: true },
      { key: "email", label: "邮箱", type: "email" as const, required: false },
      {
        key: "meal",
        label: "用餐",
        type: "select" as const,
        required: true,
        options: ["素食", "普通餐"],
      },
    ];
    expect(validateActivityRegistrationData(fields, { name: "", meal: "素食" }).error).toContain(
      "姓名",
    );
    expect(
      validateActivityRegistrationData(fields, { name: "张三", email: "bad", meal: "素食" }).error,
    ).toContain("邮箱");
    expect(
      validateActivityRegistrationData(fields, { name: "张三", email: "", meal: "其他" }).error,
    ).toContain("选项");
    expect(
      validateActivityRegistrationData(fields, {
        name: " 张三 ",
        email: "zhangsan@example.org",
        meal: "素食",
      }).data,
    ).toEqual({ name: "张三", email: "zhangsan@example.org", meal: "素食" });
  });
});
