/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import {
  addDays,
  addMonths,
  computeMembershipPeriod,
  isMembershipActive,
} from "./membership";

describe("date helpers", () => {
  it("clamps month-end when adding months", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-12-18", 12)).toBe("2027-12-18");
  });

  it("crosses year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
  });

  it("rejects invalid dates", () => {
    expect(() => addDays("2027-02-30", 1)).toThrow(RangeError);
    expect(() => addDays("2027/02/01", 1)).toThrow(RangeError);
  });
});

describe("isMembershipActive", () => {
  it("treats valid_until as inclusive", () => {
    expect(isMembershipActive("2026-12-18", "2026-12-18")).toBe(true);
    expect(isMembershipActive("2026-12-17", "2026-12-18")).toBe(false);
    expect(isMembershipActive(null, "2026-12-18")).toBe(false);
  });
});

describe("computeMembershipPeriod", () => {
  it("starts a new membership today when there is no previous validity", () => {
    expect(
      computeMembershipPeriod({ currentValidUntil: null, today: "2026-12-18", durationMonths: 12 }),
    ).toEqual({
      periodStart: "2026-12-18",
      periodEnd: "2027-12-17",
      extendsExisting: false,
    });
  });

  it("extends from the day after the current valid_until during early renewal", () => {
    expect(
      computeMembershipPeriod({
        currentValidUntil: "2026-12-31",
        today: "2026-12-18",
        durationMonths: 12,
      }),
    ).toEqual({
      periodStart: "2027-01-01",
      periodEnd: "2027-12-31",
      extendsExisting: true,
    });
  });

  it("restarts from today when the membership already expired", () => {
    expect(
      computeMembershipPeriod({
        currentValidUntil: "2026-12-01",
        today: "2026-12-18",
        durationMonths: 12,
      }),
    ).toEqual({
      periodStart: "2026-12-18",
      periodEnd: "2027-12-17",
      extendsExisting: false,
    });
  });

  it("rejects non-positive durations", () => {
    expect(() =>
      computeMembershipPeriod({ currentValidUntil: null, today: "2026-12-18", durationMonths: 0 }),
    ).toThrow(RangeError);
  });
});
