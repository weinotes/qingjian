/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { OrderStatus } from "./types";

export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["paid", "closed", "cancelled"],
  paid: ["refunded"],
  closed: [],
  cancelled: [],
  refunded: [],
};

export class OrderTransitionError extends Error {
  constructor(
    public readonly from: OrderStatus,
    public readonly to: OrderStatus,
  ) {
    super(`Illegal order status transition: ${from} -> ${to}`);
    this.name = "OrderTransitionError";
  }
}

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export function assertOrderTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransitionOrder(from, to)) {
    throw new OrderTransitionError(from, to);
  }
}

export function buildOrderNo(date: string, randomPart: string): string {
  const digits = date.replace(/-/g, "").slice(0, 8);
  const suffix = randomPart
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6)
    .padEnd(6, "0");
  return `QJ${digits}-${suffix}`;
}
