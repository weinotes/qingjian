/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import {
  orderFilterQuery,
  parseOrderFilters,
  selectPreferredPayment,
  type PaymentChoice,
} from "./order-utils";

describe("order filters", () => {
  it("normalizes supported filters and ignores invalid enum/date values", () => {
    expect(
      parseOrderFilters({
        q: "  张三  ",
        status: "paid",
        channel: "bank_transfer",
        from: "2026-12-01",
        to: "2026-02-31",
      }),
    ).toEqual({
      q: "张三",
      status: "paid",
      channel: "bank_transfer",
      from: "2026-12-01",
    });
    expect(
      parseOrderFilters({ status: "unknown", channel: "cash", from: "bad-date" }),
    ).toEqual({});
  });

  it("builds a stable query string for export links", () => {
    expect(
      orderFilterQuery({
        q: "张三",
        status: "pending",
        channel: "bank_transfer",
        from: "2026-12-01",
        to: "2026-12-31",
      }),
    ).toBe(
      "?q=%E5%BC%A0%E4%B8%89&status=pending&channel=bank_transfer&from=2026-12-01&to=2026-12-31",
    );
    expect(orderFilterQuery({})).toBe("");
  });
});

describe("selectPreferredPayment", () => {
  function payment(overrides: Partial<PaymentChoice>): PaymentChoice {
    return {
      orderId: "order-1",
      channel: "bank_transfer",
      status: "created",
      payerNote: null,
      updatedAt: new Date("2026-12-18T10:00:00+08:00"),
      ...overrides,
    };
  }

  it("prefers a paid payment over a newer pending payment", () => {
    const paid = payment({
      status: "paid",
      updatedAt: new Date("2026-12-18T09:00:00+08:00"),
    });
    const pending = payment({
      status: "created",
      updatedAt: new Date("2026-12-18T11:00:00+08:00"),
    });
    expect(selectPreferredPayment(pending, paid)).toBe(paid);
  });

  it("uses the newest record when payment statuses are equal", () => {
    const older = payment({ status: "created", payerNote: "old" });
    const newer = payment({
      status: "created",
      payerNote: "new",
      updatedAt: new Date("2026-12-18T12:00:00+08:00"),
    });
    expect(selectPreferredPayment(older, newer)).toBe(newer);
  });
});
