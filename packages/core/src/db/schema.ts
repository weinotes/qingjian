import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import type {
  ActivityMode,
  ActivityRegistrationFormSchema,
  ActivityStatus,
  ApplicationStatus,
  InvoiceStatus,
  MemberStatus,
  NotificationType,
  OrderPurpose,
  OrderStatus,
  PageStatus,
  PaymentChannel,
  PaymentStatus,
  PostStatus,
  PostVisibility,
  RegistrationStatus,
  Role,
} from "../domain/types";

const createdAt = () => timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().defaultNow();

// --- better-auth managed tables -------------------------------------------------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
  token: text("token").notNull().unique(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true, mode: "date" }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true, mode: "date" }),
  scope: text("scope"),
  password: text("password"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const authSchema = { user, session, account, verification };

// --- RBAC ------------------------------------------------------------------------

export const userRole = pgTable(
  "user_role",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").$type<Role>().notNull(),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("user_role_user_role_uq").on(t.userId, t.role),
    check("user_role_role_check", sql`${t.role} in ('super_admin','secretary','finance','editor')`),
  ],
);

// --- Membership -----------------------------------------------------------------

export const memberType = pgTable("member_type", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  code: text("code").notNull().unique(),
  feeAmount: integer("fee_amount").notNull().default(0),
  durationMonths: integer("duration_months").notNull(),
  requiresApproval: boolean("requires_approval").notNull().default(true),
  eligibilityNote: text("eligibility_note"),
  formSchema: jsonb("form_schema").notNull().default({}),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const membershipApplication = pgTable(
  "membership_application",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    memberTypeId: text("member_type_id")
      .notNull()
      .references(() => memberType.id, { onDelete: "restrict" }),
    formData: jsonb("form_data").notNull().default({}),
    status: text("status").$type<ApplicationStatus>().notNull().default("submitted"),
    reviewerId: text("reviewer_id").references(() => user.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true, mode: "date" }),
    reviewComment: text("review_comment"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("membership_application_user_idx").on(t.userId),
    index("membership_application_status_idx").on(t.status),
    check(
      "membership_application_status_check",
      sql`${t.status} in ('submitted','approved','rejected','withdrawn')`,
    ),
  ],
);

export const member = pgTable(
  "member",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: "cascade" }),
    memberNo: text("member_no").unique(),
    memberTypeId: text("member_type_id")
      .notNull()
      .references(() => memberType.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    organization: text("organization"),
    title: text("title"),
    researchField: text("research_field"),
    email: text("email"),
    phone: text("phone"),
    status: text("status").$type<MemberStatus>().notNull().default("active"),
    validFrom: date("valid_from", { mode: "string" }),
    validUntil: date("valid_until", { mode: "string" }),
    joinedAt: date("joined_at", { mode: "string" }),
    remark: text("remark"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("member_status_idx").on(t.status),
    index("member_valid_until_idx").on(t.validUntil),
    check("member_status_check", sql`${t.status} in ('active','expired','suspended','resigned')`),
  ],
);

// --- Dues & payments ------------------------------------------------------------

export const feeOrder = pgTable(
  "fee_order",
  {
    id: text("id").primaryKey(),
    orderNo: text("order_no").notNull().unique(),
    memberId: text("member_id").references(() => member.id, { onDelete: "set null" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    memberTypeId: text("member_type_id")
      .notNull()
      .references(() => memberType.id, { onDelete: "restrict" }),
    purpose: text("purpose").$type<OrderPurpose>().notNull(),
    periodStart: date("period_start", { mode: "string" }),
    periodEnd: date("period_end", { mode: "string" }),
    amount: integer("amount").notNull(),
    currency: text("currency").notNull().default("CNY"),
    status: text("status").$type<OrderStatus>().notNull().default("pending"),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }),
    paidAt: timestamp("paid_at", { withTimezone: true, mode: "date" }),
    remark: text("remark"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("fee_order_user_idx").on(t.userId),
    index("fee_order_status_idx").on(t.status),
    check("fee_order_purpose_check", sql`${t.purpose} in ('admission','renewal','event')`),
    check(
      "fee_order_status_check",
      sql`${t.status} in ('pending','paid','closed','cancelled','refunded')`,
    ),
  ],
);

export const media = pgTable("media", {
  id: text("id").primaryKey(),
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  storageKey: text("storage_key").notNull(),
  width: integer("width"),
  height: integer("height"),
  uploadedBy: text("uploaded_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const payment = pgTable(
  "payment",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => feeOrder.id, { onDelete: "restrict" }),
    channel: text("channel").$type<PaymentChannel>().notNull(),
    channelTradeNo: text("channel_trade_no").notNull(),
    amount: integer("amount").notNull(),
    status: text("status").$type<PaymentStatus>().notNull().default("created"),
    payerNote: text("payer_note"),
    proofMediaId: text("proof_media_id").references(() => media.id, { onDelete: "set null" }),
    rawPayload: jsonb("raw_payload"),
    operatorId: text("operator_id").references(() => user.id, { onDelete: "set null" }),
    paidAt: timestamp("paid_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("payment_channel_trade_no_uq").on(t.channel, t.channelTradeNo),
    index("payment_order_idx").on(t.orderId),
    check("payment_channel_check", sql`${t.channel} in ('wechat','alipay','bank_transfer','manual')`),
    check(
      "payment_status_check",
      sql`${t.status} in ('created','paid','failed','closed','refunded')`,
    ),
  ],
);

// --- P1 tables (schema frozen when the P1 features ship) -------------------------

export const feeRefund = pgTable("fee_refund", {
  id: text("id").primaryKey(),
  orderId: text("order_id")
    .notNull()
    .references(() => feeOrder.id, { onDelete: "restrict" }),
  paymentId: text("payment_id")
    .notNull()
    .references(() => payment.id, { onDelete: "restrict" }),
  amount: integer("amount").notNull(),
  reason: text("reason"),
  channelNote: text("channel_note"),
  proofMediaId: text("proof_media_id").references(() => media.id, { onDelete: "set null" }),
  operatorId: text("operator_id").references(() => user.id, { onDelete: "set null" }),
  refundedAt: timestamp("refunded_at", { withTimezone: true, mode: "date" }),
  createdAt: createdAt(),
});

export const invoiceRecord = pgTable(
  "invoice_record",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => feeOrder.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    taxNo: text("tax_no"),
    status: text("status").$type<InvoiceStatus>().notNull().default("pending"),
    invoiceNo: text("invoice_no"),
    issuedAt: timestamp("issued_at", { withTimezone: true, mode: "date" }),
    remark: text("remark"),
    operatorId: text("operator_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("invoice_record_status_check", sql`${t.status} in ('not_required','pending','issued')`),
  ],
);

// --- Activities -----------------------------------------------------------------

export const activity = pgTable(
  "activity",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    coverMediaId: text("cover_media_id").references(() => media.id, { onDelete: "set null" }),
    summary: text("summary"),
    content: text("content").notNull().default(""),
    mode: text("mode").$type<ActivityMode>().notNull().default("offline"),
    location: text("location"),
    startAt: timestamp("start_at", { withTimezone: true, mode: "date" }),
    endAt: timestamp("end_at", { withTimezone: true, mode: "date" }),
    registrationStartAt: timestamp("registration_start_at", { withTimezone: true, mode: "date" }),
    registrationEndAt: timestamp("registration_end_at", { withTimezone: true, mode: "date" }),
    capacity: integer("capacity"),
    waitlistEnabled: boolean("waitlist_enabled").notNull().default(false),
    memberOnly: boolean("member_only").notNull().default(false),
    formSchema: jsonb("form_schema")
      .$type<ActivityRegistrationFormSchema>()
      .notNull()
      .default({ fields: [] }),
    feeAmount: integer("fee_amount").notNull().default(0),
    status: text("status").$type<ActivityStatus>().notNull().default("draft"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("activity_status_idx").on(t.status),
    check("activity_mode_check", sql`${t.mode} in ('offline','online','hybrid')`),
    check(
      "activity_status_check",
      sql`${t.status} in ('draft','published','registration_closed','finished','cancelled')`,
    ),
  ],
);

export const activityRegistration = pgTable(
  "activity_registration",
  {
    id: text("id").primaryKey(),
    activityId: text("activity_id")
      .notNull()
      .references(() => activity.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    formData: jsonb("form_data").notNull().default({}),
    status: text("status").$type<RegistrationStatus>().notNull().default("confirmed"),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("activity_registration_activity_user_uq").on(t.activityId, t.userId),
    check(
      "activity_registration_status_check",
      sql`${t.status} in ('confirmed','waitlisted','cancelled','attended')`,
    ),
  ],
);

// --- Content --------------------------------------------------------------------

export const category = pgTable("category", {
  id: text("id").primaryKey(),
  parentId: text("parent_id").references((): AnyPgColumn => category.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  sortOrder: integer("sort_order").notNull().default(0),
  isVisible: boolean("is_visible").notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const post = pgTable(
  "post",
  {
    id: text("id").primaryKey(),
    categoryId: text("category_id").references(() => category.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    excerpt: text("excerpt"),
    content: text("content").notNull().default(""),
    coverMediaId: text("cover_media_id").references(() => media.id, { onDelete: "set null" }),
    status: text("status").$type<PostStatus>().notNull().default("draft"),
    visibility: text("visibility").$type<PostVisibility>().notNull().default("public"),
    isPinned: boolean("is_pinned").notNull().default(false),
    publishedAt: timestamp("published_at", { withTimezone: true, mode: "date" }),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    viewCount: integer("view_count").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("post_status_published_idx").on(t.status, t.publishedAt),
    check("post_status_check", sql`${t.status} in ('draft','published','archived')`),
    check("post_visibility_check", sql`${t.visibility} in ('public','member_only')`),
  ],
);

export const page = pgTable(
  "page",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    content: text("content").notNull().default(""),
    status: text("status").$type<PageStatus>().notNull().default("draft"),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [check("page_status_check", sql`${t.status} in ('draft','published')`)],
);

// --- Settings & audit -----------------------------------------------------------

export const setting = pgTable("setting", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: updatedAt(),
});

export const notification = pgTable(
  "notification",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type").$type<NotificationType>().notNull(),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    link: text("link"),
    dedupeKey: text("dedupe_key").unique(),
    readAt: timestamp("read_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("notification_user_created_idx").on(t.userId, t.createdAt),
    index("notification_user_read_idx").on(t.userId, t.readAt),
    check(
      "notification_type_check",
      sql`${t.type} in ('membership.approved','membership.rejected','order.paid','renewal.reminder','activity.registration','system')`,
    ),
  ],
);

export const auditLog = pgTable("audit_log", {
  id: text("id").primaryKey(),
  actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  targetType: text("target_type"),
  targetId: text("target_id"),
  diff: jsonb("diff"),
  ip: text("ip"),
  createdAt: createdAt(),
});
