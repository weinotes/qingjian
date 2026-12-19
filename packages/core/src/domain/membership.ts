/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseDateOnly(value: string): Date {
  const match = DATE_ONLY.exec(value);
  if (!match) {
    throw new RangeError(`Invalid date-only string: ${value}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new RangeError(`Invalid calendar date: ${value}`);
  }
  return date;
}

export function formatDateOnly(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(date: string, days: number): string {
  const d = parseDateOnly(date);
  d.setUTCDate(d.getUTCDate() + days);
  return formatDateOnly(d);
}

export function addMonths(date: string, months: number): string {
  const d = parseDateOnly(date);
  const day = d.getUTCDate();
  const targetMonthFirst = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetMonthFirst.getUTCFullYear(), targetMonthFirst.getUTCMonth() + 1, 0),
  ).getUTCDate();
  targetMonthFirst.setUTCDate(Math.min(day, lastDayOfTargetMonth));
  return formatDateOnly(targetMonthFirst);
}

export function isMembershipActive(
  validUntil: string | null | undefined,
  today: string,
): boolean {
  if (!validUntil) return false;
  return validUntil >= today;
}

export interface MembershipPeriodInput {
  currentValidUntil: string | null | undefined;
  today: string;
  durationMonths: number;
}

export interface MembershipPeriod {
  periodStart: string;
  periodEnd: string;
  extendsExisting: boolean;
}

/**
 * Renewal rule: if the membership is still valid, the new period starts the day
 * after `currentValidUntil`; otherwise (new or expired) it starts today.
 * The end date is inclusive and equals periodStart + durationMonths - 1 day.
 */
export function computeMembershipPeriod(input: MembershipPeriodInput): MembershipPeriod {
  if (!Number.isInteger(input.durationMonths) || input.durationMonths <= 0) {
    throw new RangeError("durationMonths must be a positive integer");
  }
  const extendsExisting = isMembershipActive(input.currentValidUntil, input.today);
  const periodStart = extendsExisting
    ? addDays(input.currentValidUntil as string, 1)
    : input.today;
  const periodEnd = addDays(addMonths(periodStart, input.durationMonths), -1);
  return { periodStart, periodEnd, extendsExisting };
}
