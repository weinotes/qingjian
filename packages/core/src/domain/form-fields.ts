/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { FORM_FIELD_TYPES, type FormField } from "./types";

const MAX_FORM_FIELDS = 20;
const FIELD_KEY_PATTERN = /^[a-z][a-zA-Z0-9_]{0,39}$/;
const FIELD_TYPE_SET = new Set<string>(FORM_FIELD_TYPES);

export interface ValidateFormFieldsOptions {
  /** Keys that must stay present and mandatory, e.g. `name` used as the display column. */
  anchorKeys?: readonly string[];
}

function cloneFields(fields: readonly FormField[]): FormField[] {
  return fields.map((field) => ({
    ...field,
    ...(field.options ? { options: [...field.options] } : {}),
  }));
}

function normalizeField(
  value: unknown,
  anchorKeys: readonly string[],
): { field?: FormField; error?: string } {
  if (!value || typeof value !== "object") return { error: "表单字段配置格式不正确" };
  const candidate = value as Record<string, unknown>;
  const key = typeof candidate.key === "string" ? candidate.key.trim() : "";
  const label = typeof candidate.label === "string" ? candidate.label.trim() : "";
  const type = typeof candidate.type === "string" ? candidate.type : "";
  if (!FIELD_KEY_PATTERN.test(key)) {
    return { error: "字段标识须以小写字母开头，仅可包含字母、数字和下划线，最长 40 位" };
  }
  if (!FIELD_TYPE_SET.has(type)) return { error: `字段「${label || key}」的类型无效` };
  if (label.length < 1 || label.length > 60) {
    return { error: `字段「${key}」的名称须为 1–60 个字符` };
  }

  let options: string[] | undefined;
  if (type === "select") {
    const rawOptions = Array.isArray(candidate.options) ? candidate.options : [];
    options = [
      ...new Set(
        rawOptions
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim())
          .filter(Boolean),
      ),
    ];
    if (options.length === 0 || options.length > 20 || options.some((item) => item.length > 80)) {
      return { error: `下拉字段「${label}」须配置 1–20 个选项，每个选项不超过 80 个字符` };
    }
  }

  const anchor = anchorKeys.includes(key);
  return {
    field: {
      key,
      label,
      type: candidate.type as FormField["type"],
      required: anchor ? true : candidate.required === true,
      ...(options ? { options } : {}),
    },
  };
}

export function validateFormFields(
  input: unknown,
  options: ValidateFormFieldsOptions = {},
): { fields?: FormField[]; error?: string } {
  const anchorKeys = options.anchorKeys ?? [];
  const rawFields =
    input && typeof input === "object" && "fields" in input
      ? (input as { fields?: unknown }).fields
      : input;
  if (!Array.isArray(rawFields) || rawFields.length === 0) {
    return { error: "表单至少需要一个字段" };
  }
  if (rawFields.length > MAX_FORM_FIELDS) {
    return { error: `表单最多支持 ${MAX_FORM_FIELDS} 个字段` };
  }

  const fields: FormField[] = [];
  const seenKeys = new Set<string>();
  for (const rawField of rawFields) {
    const normalized = normalizeField(rawField, anchorKeys);
    if (normalized.error || !normalized.field) return { error: normalized.error };
    if (seenKeys.has(normalized.field.key)) {
      return { error: `字段标识「${normalized.field.key}」重复` };
    }
    seenKeys.add(normalized.field.key);
    fields.push(normalized.field);
  }

  for (const anchorKey of anchorKeys) {
    if (!seenKeys.has(anchorKey)) {
      return { error: `表单必须保留 ${anchorKey} 字段用于显示填写人` };
    }
  }
  return { fields };
}

/** Reads a stored schema, falling back to defaults when it is empty or malformed. */
export function getFormFields(
  schema: unknown,
  defaults: readonly FormField[],
  options: ValidateFormFieldsOptions = {},
): FormField[] {
  const normalized = validateFormFields(schema, options);
  return normalized.fields ? normalized.fields : cloneFields(defaults);
}

function validateFieldValue(field: FormField, value: string): string | null {
  if (field.required && value.length === 0) return `请填写「${field.label}」`;
  if (value.length === 0) return null;
  if (field.type === "textarea" && value.length > 2000) {
    return `「${field.label}」不能超过 2000 个字符`;
  }
  if (field.type !== "textarea" && value.length > 254) {
    return `「${field.label}」不能超过 254 个字符`;
  }
  if (field.type === "tel" && value.length > 30) return `「${field.label}」不能超过 30 个字符`;
  if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return `「${field.label}」邮箱格式不正确`;
  }
  if (field.type === "number" && !Number.isFinite(Number(value))) {
    return `「${field.label}」须填写数字`;
  }
  if (field.type === "select" && !(field.options ?? []).includes(value)) {
    return `「${field.label}」选项无效`;
  }
  return null;
}

export function validateFormData(
  fields: readonly FormField[],
  raw: Record<string, unknown>,
): { data?: Record<string, string>; error?: string } {
  const data: Record<string, string> = {};
  for (const field of fields) {
    const rawValue = raw[field.key];
    const value = typeof rawValue === "string" ? rawValue.trim() : "";
    const error = validateFieldValue(field, value);
    if (error) return { error };
    data[field.key] = value;
  }
  return { data };
}

/** Collects `field_<key>` entries from a submitted form, as used by dynamic forms. */
export function readFormValues(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [name, value] of formData.entries()) {
    if (name.startsWith("field_") && typeof value === "string") {
      values[name.slice("field_".length)] = value;
    }
  }
  return values;
}
