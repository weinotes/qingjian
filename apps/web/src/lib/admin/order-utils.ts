/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ORDER_STATUSES,
  PAYMENT_CHANNELS,
  and,
  eq,
  feeOrder,
  gte,
  ilike,
  lt,
  member,
  or,
  payment,
  sql,
  user,
  type OrderStatus,
  type PaymentChannel,
  type PaymentStatus,
} from "@qingjian/core";

import { nextCalendarDate, parseCalendarDate, shanghaiDayStart } from "./date-range";

export interface OrderFilters {
  q?: string;
  status?: OrderStatus;
  channel?: PaymentChannel;
  from?: string;
  to?: string;
}

export interface OrderFilterInput {
  q?: string;
  status?: string;
  channel?: string;
  from?: string;
  to?: string;
}

const ORDER_STATUS_SET = new Set<string>(ORDER_STATUSES);
const PAYMENT_CHANNEL_SET = new Set<string>(PAYMENT_CHANNELS);

export function parseOrderFilters(input: OrderFilterInput): OrderFilters {
  const filters: OrderFilters = {};
  const keyword = input.q?.trim();
  if (keyword) filters.q = keyword.slice(0, 100);
  if (input.status && ORDER_STATUS_SET.has(input.status)) {
    filters.status = input.status as OrderStatus;
  }
  if (input.channel && PAYMENT_CHANNEL_SET.has(input.channel)) {
    filters.channel = input.channel as PaymentChannel;
  }
  const from = parseCalendarDate(input.from);
  const to = parseCalendarDate(input.to);
  if (from) filters.from = from;
  if (to) filters.to = to;
  return filters;
}

export function buildOrderWhere(filters: OrderFilters) {
  const keyword = filters.q;
  return and(
    filters.status ? eq(feeOrder.status, filters.status) : undefined,
    filters.channel
      ? sql`exists (
          select 1
          from ${payment}
          where ${payment.orderId} = ${feeOrder.id}
            and ${payment.channel} = ${filters.channel}
        )`
      : undefined,
    filters.from ? gte(feeOrder.createdAt, shanghaiDayStart(filters.from)) : undefined,
    filters.to
      ? lt(feeOrder.createdAt, shanghaiDayStart(nextCalendarDate(filters.to)))
      : undefined,
    keyword
      ? or(
          ilike(feeOrder.orderNo, `%${keyword}%`),
          ilike(member.name, `%${keyword}%`),
          ilike(member.memberNo, `%${keyword}%`),
          ilike(user.email, `%${keyword}%`),
        )
      : undefined,
  );
}

export function orderFilterQuery(filters: OrderFilters): string {
  const search = new URLSearchParams();
  for (const key of ["q", "status", "channel", "from", "to"] as const) {
    const value = filters[key];
    if (value) search.set(key, value);
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export interface PaymentChoice {
  orderId: string;
  channel: PaymentChannel;
  status: PaymentStatus;
  payerNote: string | null;
  updatedAt: Date;
}

function paymentPriority(status: PaymentStatus): number {
  if (status === "paid") return 4;
  if (status === "created") return 3;
  if (status === "failed") return 2;
  if (status === "refunded") return 1;
  return 0;
}

export function selectPreferredPayment<T extends PaymentChoice>(
  current: T | undefined,
  candidate: T,
): T {
  if (!current) return candidate;
  const priorityDifference = paymentPriority(candidate.status) - paymentPriority(current.status);
  if (priorityDifference !== 0) {
    return priorityDifference > 0 ? candidate : current;
  }
  return candidate.updatedAt > current.updatedAt ? candidate : current;
}
