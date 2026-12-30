/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

export const ROLES = ["super_admin", "secretary", "finance", "editor"] as const;
export type Role = (typeof ROLES)[number];

export const APPLICATION_STATUSES = ["submitted", "approved", "rejected", "withdrawn"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const MEMBER_STATUSES = ["active", "expired", "suspended", "resigned"] as const;
export type MemberStatus = (typeof MEMBER_STATUSES)[number];

export const ORDER_PURPOSES = ["admission", "renewal", "event"] as const;
export type OrderPurpose = (typeof ORDER_PURPOSES)[number];

export const ORDER_STATUSES = ["pending", "paid", "closed", "cancelled", "refunded"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_CHANNELS = ["wechat", "alipay", "bank_transfer", "manual"] as const;
export type PaymentChannel = (typeof PAYMENT_CHANNELS)[number];

export const PAYMENT_STATUSES = ["created", "paid", "failed", "closed", "refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const ACTIVITY_MODES = ["offline", "online", "hybrid"] as const;
export type ActivityMode = (typeof ACTIVITY_MODES)[number];

export const FORM_FIELD_TYPES = [
  "text",
  "textarea",
  "tel",
  "email",
  "number",
  "select",
] as const;
export type FormFieldType = (typeof FORM_FIELD_TYPES)[number];

export interface FormField {
  key: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  options?: string[];
}

export interface FormSchema {
  fields: FormField[];
}

export const ACTIVITY_FIELD_TYPES = FORM_FIELD_TYPES;
export type ActivityFieldType = FormFieldType;
export type ActivityRegistrationField = FormField;
export type ActivityRegistrationFormSchema = FormSchema;

export const ACTIVITY_STATUSES = [  "draft",
  "published",
  "registration_closed",
  "finished",
  "cancelled",
] as const;
export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];

export const REGISTRATION_STATUSES = [
  "pending_payment",
  "confirmed",
  "waitlisted",
  "cancelled",
  "attended",
] as const;
export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number];

export const POST_STATUSES = ["draft", "published", "archived"] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

export const POST_VISIBILITIES = ["public", "member_only"] as const;
export type PostVisibility = (typeof POST_VISIBILITIES)[number];

export const PAGE_STATUSES = ["draft", "published"] as const;
export type PageStatus = (typeof PAGE_STATUSES)[number];

export const INVOICE_STATUSES = ["not_required", "pending", "issued"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const NOTIFICATION_TYPES = [
  "membership.approved",
  "membership.rejected",
  "order.paid",
  "renewal.reminder",
  "activity.registration",
  "system",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const CALL_FOR_PAPERS_STATUSES = ["draft", "open", "closed"] as const;
export type CallForPapersStatus = (typeof CALL_FOR_PAPERS_STATUSES)[number];

export const PAPER_SUBMISSION_STATUSES = [
  "submitted",
  "revision",
  "accepted",
  "rejected",
] as const;
export type PaperSubmissionStatus = (typeof PAPER_SUBMISSION_STATUSES)[number];

export const PAPER_RECOMMENDATIONS = ["accept", "revise", "reject"] as const;
export type PaperRecommendation = (typeof PAPER_RECOMMENDATIONS)[number];

export const ELECTION_STATUSES = ["draft", "voting", "closed"] as const;
export type ElectionStatus = (typeof ELECTION_STATUSES)[number];

export const MEMBER_WORK_TYPES = ["poetry", "calligraphy", "painting", "other"] as const;
export type MemberWorkType = (typeof MEMBER_WORK_TYPES)[number];

export const MEMBER_WORK_STATUSES = ["pending", "published", "rejected"] as const;
export type MemberWorkStatus = (typeof MEMBER_WORK_STATUSES)[number];
