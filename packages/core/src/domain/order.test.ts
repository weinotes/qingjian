/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { assertOrderTransition, buildOrderNo, canTransitionOrder, OrderTransitionError } from "./order";

describe("order state machine", () => {
  it("allows only documented transitions", () => {
    expect(canTransitionOrder("pending", "paid")).toBe(true);
    expect(canTransitionOrder("pending", "closed")).toBe(true);
    expect(canTransitionOrder("pending", "cancelled")).toBe(true);
    expect(canTransitionOrder("paid", "refunded")).toBe(true);

    expect(canTransitionOrder("pending", "refunded")).toBe(false);
    expect(canTransitionOrder("closed", "paid")).toBe(false);
    expect(canTransitionOrder("cancelled", "paid")).toBe(false);
    expect(canTransitionOrder("paid", "pending")).toBe(false);
  });

  it("throws a typed error on illegal transitions", () => {
    expect(() => assertOrderTransition("paid", "pending")).toThrow(OrderTransitionError);
    expect(() => assertOrderTransition("pending", "paid")).not.toThrow();
  });

  it("builds order numbers", () => {
    expect(buildOrderNo("2026-12-18", "a1b2c3d4")).toBe("QJ20261218-A1B2C3");
    expect(buildOrderNo("2026-01-05", "xy")).toBe("QJ20260105-XY0000");
  });
});
