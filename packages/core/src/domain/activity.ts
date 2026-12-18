import {
  ACTIVITY_FIELD_TYPES,
  type ActivityFieldType,
  type ActivityRegistrationField,
} from "./types";

export type RegistrationDecision = "confirmed" | "waitlisted" | "full";

const MAX_REGISTRATION_FIELDS = 20;
const FIELD_KEY_PATTERN = /^[a-z][a-z0-9_]{0,39}$/;
const FIELD_TYPE_SET = new Set<string>(ACTIVITY_FIELD_TYPES);

export const DEFAULT_ACTIVITY_REGISTRATION_FIELDS: readonly ActivityRegistrationField[] = [
  { key: "name", label: "姓名", type: "text", required: true },
  { key: "phone", label: "联系电话", type: "tel", required: false },
  { key: "organization", label: "工作单位", type: "text", required: false },
  { key: "remark", label: "备注", type: "textarea", required: false },
];

function cloneFields(fields: readonly ActivityRegistrationField[]): ActivityRegistrationField[] {
  return fields.map((field) => ({
    ...field,
    ...(field.options ? { options: [...field.options] } : {}),
  }));
}

function normalizeField(value: unknown): { field?: ActivityRegistrationField; error?: string } {
  if (!value || typeof value !== "object") return { error: "报名字段配置格式不正确" };
  const candidate = value as Record<string, unknown>;
  const key = typeof candidate.key === "string" ? candidate.key.trim().toLowerCase() : "";
  const label = typeof candidate.label === "string" ? candidate.label.trim() : "";
  const type = typeof candidate.type === "string" ? candidate.type : "";
  if (!FIELD_KEY_PATTERN.test(key)) {
    return { error: "字段标识须以小写字母开头，仅可包含小写字母、数字和下划线，最长 40 位" };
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

  return {
    field: {
      key,
      label,
      type: type as ActivityFieldType,
      required: key === "name" ? true : candidate.required === true,
      ...(options ? { options } : {}),
    },
  };
}

export function validateActivityRegistrationFields(
  input: unknown,
): { fields?: ActivityRegistrationField[]; error?: string } {
  const rawFields =
    input && typeof input === "object" && "fields" in input
      ? (input as { fields?: unknown }).fields
      : input;
  if (!Array.isArray(rawFields) || rawFields.length === 0) {
    return { error: "报名表单至少需要一个字段" };
  }
  if (rawFields.length > MAX_REGISTRATION_FIELDS) {
    return { error: `报名表单最多支持 ${MAX_REGISTRATION_FIELDS} 个字段` };
  }

  const fields: ActivityRegistrationField[] = [];
  const seenKeys = new Set<string>();
  for (const rawField of rawFields) {
    const normalized = normalizeField(rawField);
    if (normalized.error || !normalized.field) return { error: normalized.error };
    if (seenKeys.has(normalized.field.key)) {
      return { error: `字段标识「${normalized.field.key}」重复` };
    }
    seenKeys.add(normalized.field.key);
    fields.push(normalized.field);
  }

  if (!seenKeys.has("name")) return { error: "报名表单必须保留 name 字段用于显示报名人" };
  return { fields };
}

export function getActivityRegistrationFields(schema: unknown): ActivityRegistrationField[] {
  const normalized = validateActivityRegistrationFields(schema);
  return normalized.fields ? normalized.fields : cloneFields(DEFAULT_ACTIVITY_REGISTRATION_FIELDS);
}

function validateFieldValue(field: ActivityRegistrationField, value: string): string | null {
  if (field.required && value.length === 0) return `请填写「${field.label}」`;
  if (value.length === 0) return null;
  if (field.type === "textarea" && value.length > 2000) return `「${field.label}」不能超过 2000 个字符`;
  if (field.type !== "textarea" && value.length > 254) return `「${field.label}」不能超过 254 个字符`;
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

export function validateActivityRegistrationData(
  fields: readonly ActivityRegistrationField[],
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
