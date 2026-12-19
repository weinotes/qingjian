/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { getFormFields, validateFormFields } from "./form-fields";
import type { FormField } from "./types";

const MEMBERSHIP_ANCHOR_KEYS = ["name"] as const;

/** Mirrors the columns of the member archive, so a fresh install behaves as before. */
export const DEFAULT_MEMBERSHIP_APPLICATION_FIELDS: readonly FormField[] = [
  { key: "name", label: "姓名", type: "text", required: true },
  { key: "organization", label: "工作单位", type: "text", required: false },
  { key: "title", label: "职称 / 职务", type: "text", required: false },
  { key: "researchField", label: "研究领域", type: "text", required: false },
  { key: "phone", label: "联系电话", type: "tel", required: false },
  { key: "email", label: "联系邮箱", type: "email", required: false },
];

export function validateMembershipFormFields(
  input: unknown,
): { fields?: FormField[]; error?: string } {
  return validateFormFields(input, { anchorKeys: MEMBERSHIP_ANCHOR_KEYS });
}

export function getMembershipFormFields(schema: unknown): FormField[] {
  return getFormFields(schema, DEFAULT_MEMBERSHIP_APPLICATION_FIELDS, {
    anchorKeys: MEMBERSHIP_ANCHOR_KEYS,
  });
}
