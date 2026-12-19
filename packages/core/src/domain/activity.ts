/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { getFormFields, validateFormData, validateFormFields } from "./form-fields";
import type { FormField } from "./types";

export type RegistrationDecision = "confirmed" | "waitlisted" | "full";

const ACTIVITY_ANCHOR_KEYS = ["name"] as const;

export const DEFAULT_ACTIVITY_REGISTRATION_FIELDS: readonly FormField[] = [
  { key: "name", label: "姓名", type: "text", required: true },
  { key: "phone", label: "联系电话", type: "tel", required: false },
  { key: "organization", label: "工作单位", type: "text", required: false },
  { key: "remark", label: "备注", type: "textarea", required: false },
];

export function validateActivityRegistrationFields(
  input: unknown,
): { fields?: FormField[]; error?: string } {
  return validateFormFields(input, { anchorKeys: ACTIVITY_ANCHOR_KEYS });
}

export function getActivityRegistrationFields(schema: unknown): FormField[] {
  return getFormFields(schema, DEFAULT_ACTIVITY_REGISTRATION_FIELDS, {
    anchorKeys: ACTIVITY_ANCHOR_KEYS,
  });
}

export function validateActivityRegistrationData(
  fields: readonly FormField[],
  raw: Record<string, unknown>,
): { data?: Record<string, string>; error?: string } {
  return validateFormData(fields, raw);
}

export function decideRegistrationStatus(input: {
  confirmedCount: number;
  capacity: number | null | undefined;
  waitlistEnabled: boolean;
}): RegistrationDecision {
  const { confirmedCount, capacity, waitlistEnabled } = input;
  if (capacity == null || confirmedCount < capacity) return "confirmed";
  return waitlistEnabled ? "waitlisted" : "full";
}

export function isRegistrationWindowOpen(input: {
  status: string;
  registrationStartAt?: Date | null;
  registrationEndAt?: Date | null;
  now?: Date;
}): boolean {
  const now = input.now ?? new Date();
  if (input.status !== "published") return false;
  if (input.registrationStartAt && now < input.registrationStartAt) return false;
  if (input.registrationEndAt && now > input.registrationEndAt) return false;
  return true;
}

/** Formats an instant as a YYYY-MM-DD calendar day in Asia/Shanghai. */
export function formatShanghaiDay(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(date);
}

/** Selects activities whose start falls on the given Asia/Shanghai calendar day. */
export function selectActivitiesStartingOn<T extends { startAt: Date | null }>(
  activities: readonly T[],
  day: string,
): T[] {
  return activities.filter(
    (item) => item.startAt !== null && formatShanghaiDay(item.startAt) === day,
  );
}
