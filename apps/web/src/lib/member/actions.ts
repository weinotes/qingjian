/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  and,
  buildOrderNo,
  computeMembershipPeriod,
  count,
  DEFAULT_MEMBERSHIP_APPLICATION_FIELDS,
  eq,
  feeOrder,
  getMembershipFormFields,
  isNull,
  member,
  memberAttachment,
  membershipApplication,
  memberType,
  nextMemberNo,
  parseYuanToFen,
  readFormValues,
  sql,
  user,
  validateFormData,
  validateMembershipFormFields,
} from "@qingjian/core";

import type { ActionState } from "@/lib/admin/action-state";
import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { discardMedia, storeAttachmentUpload } from "@/lib/media-store";
import { notifyUser } from "@/lib/notify";
import { emitWebhook } from "@/lib/webhooks";
import { requireAdmin, requireUser } from "@/lib/session";
import { getOrderExpirySettings } from "@/lib/site";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function nullable(value: string | undefined | null): string | null {
  return value && value.length > 0 ? value : null;
}

function todayShanghai(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
}

const optionalText = (max: number) => z.string().trim().max(max).optional();
const dateOnly = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "日期格式应为 YYYY-MM-DD");

// --- Member portal: apply ---------------------------------------------------------

export async function submitApplication(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const sessionUser = await requireUser();
  const memberTypeId = field(formData, "memberTypeId").trim();
  if (!memberTypeId) return { error: "请选择会员类型" };

  const db = getDb();
  try {
    const typeRows = await db.select().from(memberType).where(eq(memberType.id, memberTypeId));
    const type = typeRows[0];
    if (!type || !type.isActive) {
      return { error: "所选会员类型不可申请" };
    }
    const fields = getMembershipFormFields(type.formSchema);
    const validated = validateFormData(fields, readFormValues(formData));
    if (!validated.data) return { error: validated.error ?? "输入有误" };
    const data = validated.data;
    const email = data.email || sessionUser.email;

    const existingMember = await db
      .select({ id: member.id })
      .from(member)
      .where(eq(member.userId, sessionUser.id));
    if (existingMember[0]) return { error: "您已经是会员，无需重复申请" };

    const pending = await db
      .select({ id: membershipApplication.id })
      .from(membershipApplication)
      .where(
        and(
          eq(membershipApplication.userId, sessionUser.id),
          eq(membershipApplication.memberTypeId, memberTypeId),
          eq(membershipApplication.status, "submitted"),
        ),
      );
    if (pending[0]) return { error: "您已提交过该类型的入会申请，请等待审核" };

    const attachmentFile = formData.get("attachment");
    let attachmentMedia: { id: string; filename: string } | null = null;
    if (attachmentFile instanceof File && attachmentFile.size > 0) {
      const stored = await storeAttachmentUpload(attachmentFile, sessionUser.id);
      if (!stored.ok) return { error: stored.error };
      attachmentMedia = stored.media;
    }

    const applicationId = randomUUID();
    await db.insert(membershipApplication).values({
      id: applicationId,
      userId: sessionUser.id,
      memberTypeId,
      formData: { ...data, email },
      status: "submitted",
    });
    if (attachmentMedia) {
      await db.insert(memberAttachment).values({
        id: randomUUID(),
        userId: sessionUser.id,
        applicationId,
        mediaId: attachmentMedia.id,
        label: "入会申请材料",
      });
    }
  } catch {
    return { error: "提交失败，请稍后重试" };
  }

  revalidatePath("/member");
  revalidatePath("/admin/members/applications");
  redirect("/member");
}

// --- Admin: review applications -----------------------------------------------------

export async function approveApplicationAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("members.review");
  const id = field(formData, "id");
  if (!id) redirect("/admin/members/applications");
  const db = getDb();

  const rows = await db.select().from(membershipApplication).where(eq(membershipApplication.id, id));
  const application = rows[0];
  if (!application || application.status !== "submitted") {
    redirect("/admin/members/applications");
  }

  const form = (application.formData ?? {}) as Record<string, string | undefined>;
  const userRows = await db
    .select({ name: user.name, email: user.email })
    .from(user)
    .where(eq(user.id, application.userId));
  const applicant = userRows[0];
  const reviewComment = nullable(field(formData, "comment"));
  const now = new Date();

  let generatedMemberNo: string | null = null;
  let admissionOrderId: string | null = null;
  let admissionOrderNo: string | null = null;
  let admissionAmount = 0;
  const expirySettings = await getOrderExpirySettings();

  const outcome = await db.transaction(async (tx) => {
    // Serialize approvals so member numbers stay unique under concurrent reviews.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('membership:approve')::bigint)`);

    const claimed = await tx
      .update(membershipApplication)
      .set({
        status: "approved",
        reviewerId: session.user.id,
        reviewedAt: now,
        reviewComment,
        updatedAt: now,
      })
      .where(
        and(eq(membershipApplication.id, application.id), eq(membershipApplication.status, "submitted")),
      )
      .returning({ id: membershipApplication.id });
    if (claimed.length === 0) return { ok: false as const };

    const typeRows = await tx
      .select()
      .from(memberType)
      .where(eq(memberType.id, application.memberTypeId));
    const type = typeRows[0];
    const today = todayShanghai();

    const existingMember = await tx
      .select({ id: member.id, validUntil: member.validUntil })
      .from(member)
      .where(eq(member.userId, application.userId));
    let memberId = existingMember[0]?.id ?? null;
    let currentValidUntil = existingMember[0]?.validUntil ?? null;

    if (!memberId) {
      const existingNumbers = await tx.select({ memberNo: member.memberNo }).from(member);
      const year = Number(today.slice(0, 4));
      generatedMemberNo = nextMemberNo(
        existingNumbers.map((row) => row.memberNo),
        year,
      );
      memberId = randomUUID();
      const freePeriod =
        type && type.feeAmount <= 0
          ? computeMembershipPeriod({
              currentValidUntil: null,
              today,
              durationMonths: type.durationMonths,
            })
          : null;
      await tx.insert(member).values({
        id: memberId,
        userId: application.userId,
        memberNo: generatedMemberNo,
        memberTypeId: application.memberTypeId,
        name: form.name ?? applicant?.name ?? "会员",
        organization: nullable(form.organization),
        title: nullable(form.title),
        researchField: nullable(form.researchField),
        phone: nullable(form.phone),
        email: nullable(form.email),
        status: "active",
        validFrom: freePeriod?.periodStart ?? null,
        validUntil: freePeriod?.periodEnd ?? null,
        joinedAt: today,
      });
      currentValidUntil = freePeriod?.periodEnd ?? null;
    }

    if (type && type.feeAmount > 0) {
      const pending = await tx
        .select({ id: feeOrder.id })
        .from(feeOrder)
        .where(
          and(
            eq(feeOrder.memberId, memberId),
            eq(feeOrder.purpose, "admission"),
            eq(feeOrder.status, "pending"),
          ),
        );
      if (!pending[0]) {
        const period = computeMembershipPeriod({
          currentValidUntil,
          today,
          durationMonths: type.durationMonths,
        });
        admissionOrderId = randomUUID();
        admissionOrderNo = buildOrderNo(today, admissionOrderId);
        admissionAmount = type.feeAmount;
        await tx.insert(feeOrder).values({
          id: admissionOrderId,
          orderNo: admissionOrderNo,
          memberId,
          userId: application.userId,
          memberTypeId: type.id,
          purpose: "admission",
          periodStart: period.periodStart,
          periodEnd: period.periodEnd,
          amount: type.feeAmount,
          currency: "CNY",
          status: "pending",
          expiresAt: new Date(Date.now() + expirySettings.admissionDays * 24 * 60 * 60 * 1000),
          createdBy: session.user.id,
        });
      }
    }

    return { ok: true as const };
  });

  if (!outcome.ok) redirect("/admin/members/applications");

  await writeAudit({
    actorId: session.user.id,
    action: "membership.approve",
    targetType: "membership_application",
    targetId: application.id,
    diff: {
      userId: application.userId,
      memberTypeId: application.memberTypeId,
      admissionOrderNo,
    },
  });

  await notifyUser({
    userId: application.userId,
    email: nullable(form.email) ?? applicant?.email ?? null,
    type: "membership.approved",
    title: "入会申请已通过",
    body: admissionOrderNo
      ? `恭喜！您的入会申请已通过审核${generatedMemberNo ? `，会员编号：${generatedMemberNo}` : ""}。请前往会员中心缴纳会费 ¥${(admissionAmount / 100).toFixed(2)}，缴费确认后会员权益生效。`
      : `恭喜！您的入会申请已通过审核${generatedMemberNo ? `，会员编号：${generatedMemberNo}` : ""}。请前往会员中心查看会员档案。`,
    link: admissionOrderId ? `/member/orders/${admissionOrderId}` : "/member",
  });
  await emitWebhook("member.approved", {
    userId: application.userId,
    memberNo: generatedMemberNo,
    memberTypeId: application.memberTypeId,
  });

  revalidatePath("/admin/members/applications");
  revalidatePath("/admin/members");
  revalidatePath("/member");
  revalidatePath("/member/orders");
  redirect("/admin/members/applications");
}

export async function rejectApplicationAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("members.review");
  const id = field(formData, "id");
  if (!id) redirect("/admin/members/applications");
  const db = getDb();
  const rows = await db.select().from(membershipApplication).where(eq(membershipApplication.id, id));
  const application = rows[0];
  if (!application || application.status !== "submitted") {
    redirect("/admin/members/applications");
  }

  const reviewComment = nullable(field(formData, "comment"));
  await db
    .update(membershipApplication)
    .set({
      status: "rejected",
      reviewerId: session.user.id,
      reviewedAt: new Date(),
      reviewComment,
      updatedAt: new Date(),
    })
    .where(eq(membershipApplication.id, application.id));

  await writeAudit({
    actorId: session.user.id,
    action: "membership.reject",
    targetType: "membership_application",
    targetId: application.id,
    diff: { userId: application.userId, comment: field(formData, "comment") || null },
  });

  const form = (application.formData ?? {}) as Record<string, string | undefined>;
  const applicantRows = await db
    .select({ email: user.email })
    .from(user)
    .where(eq(user.id, application.userId));
  await notifyUser({
    userId: application.userId,
    email: nullable(form.email) ?? applicantRows[0]?.email ?? null,
    type: "membership.rejected",
    title: "入会申请未通过",
    body: reviewComment
      ? `很抱歉，您的入会申请未通过审核。审核意见：${reviewComment}`
      : "很抱歉，您的入会申请未通过审核，您可以修改信息后重新提交申请。",
    link: "/member/apply",
  });
  await emitWebhook("member.rejected", {
    userId: application.userId,
    comment: reviewComment,
  });

  revalidatePath("/admin/members/applications");
  revalidatePath("/member");
  redirect("/admin/members/applications");
}

// --- Admin: member types ------------------------------------------------------------

const memberTypeSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "请填写类型名称").max(100),
  code: z
    .string()
    .trim()
    .regex(/^[a-z0-9_]{2,40}$/, "标识 code 仅支持小写字母、数字与下划线（2-40 位）"),
  feeYuan: z.string().trim().min(1, "请填写会费金额（元）"),
  durationMonths: z.coerce.number().int().min(1, "有效期至少 1 个月").max(120, "有效期过长"),
  requiresApproval: z.boolean(),
  isActive: z.boolean(),
  sortOrder: z.coerce.number().int().min(0).max(9999),
  eligibilityNote: optionalText(500),
  formSchema: z.string().optional(),
});

export async function saveMemberType(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireAdmin("members.edit");
  const parsed = memberTypeSchema.safeParse({
    id: field(formData, "id") || undefined,
    name: field(formData, "name"),
    code: field(formData, "code"),
    feeYuan: field(formData, "feeYuan"),
    durationMonths: field(formData, "durationMonths"),
    requiresApproval: formData.get("requiresApproval") === "on",
    isActive: formData.get("isActive") === "on",
    sortOrder: field(formData, "sortOrder") || "0",
    eligibilityNote: field(formData, "eligibilityNote"),
    formSchema: field(formData, "formSchema"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "输入有误" };
  const data = parsed.data;
  const feeAmount = parseYuanToFen(data.feeYuan);
  if (feeAmount === null) return { error: "会费金额格式不正确（最多两位小数）" };

  let fields = [...DEFAULT_MEMBERSHIP_APPLICATION_FIELDS];
  if ((data.formSchema ?? "").trim()) {
    let decoded: unknown;
    try {
      decoded = JSON.parse(data.formSchema ?? "");
    } catch {
      return { error: "报名表单配置解析失败，请重新保存会员类型" };
    }
    const validated = validateMembershipFormFields(decoded);
    if (!validated.fields) return { error: validated.error ?? "报名表单字段配置无效" };
    fields = validated.fields;
  }

  const db = getDb();
  try {
    const existingRows = data.id
      ? await db.select().from(memberType).where(eq(memberType.id, data.id))
      : [];
    const existing = existingRows[0];
    if (data.id && !existing) return { error: "会员类型不存在" };

    const codeRows = await db
      .select({ id: memberType.id })
      .from(memberType)
      .where(eq(memberType.code, data.code));
    if (codeRows[0] && codeRows[0].id !== data.id) return { error: "该标识 code 已被使用" };

    const id = data.id ?? randomUUID();
    const values = {
      name: data.name,
      code: data.code,
      feeAmount,
      durationMonths: data.durationMonths,
      requiresApproval: data.requiresApproval,
      eligibilityNote: nullable(data.eligibilityNote),
      isActive: data.isActive,
      sortOrder: data.sortOrder,
      formSchema: { fields },
      updatedAt: new Date(),
    };
    if (data.id) {
      await db.update(memberType).set(values).where(eq(memberType.id, data.id));
    } else {
      await db.insert(memberType).values({ id, ...values });
    }
    await writeAudit({
      actorId: session.user.id,
      action: data.id ? "member_type.update" : "member_type.create",
      targetType: "member_type",
      targetId: id,
      diff: {
        name: data.name,
        code: data.code,
        feeAmount,
        fieldCount: fields.length,
      },
    });
  } catch {
    return { error: "保存失败，请稍后重试" };
  }

  revalidatePath("/admin/member-types");
  revalidatePath("/member/apply");
  redirect("/admin/member-types");
}

export async function deleteMemberTypeAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("members.edit");
  const id = field(formData, "id");
  if (!id) redirect("/admin/member-types");
  const db = getDb();
  const [[memberCount], [applicationCount]] = await Promise.all([
    db.select({ value: count() }).from(member).where(eq(member.memberTypeId, id)),
    db
      .select({ value: count() })
      .from(membershipApplication)
      .where(eq(membershipApplication.memberTypeId, id)),
  ]);
  if ((memberCount?.value ?? 0) > 0 || (applicationCount?.value ?? 0) > 0) {
    redirect("/admin/member-types?error=in_use");
  }
  const existing = await db.select().from(memberType).where(eq(memberType.id, id));
  await db.delete(memberType).where(eq(memberType.id, id));
  await writeAudit({
    actorId: session.user.id,
    action: "member_type.delete",
    targetType: "member_type",
    targetId: id,
    diff: existing[0] ? { name: existing[0].name, code: existing[0].code } : null,
  });
  revalidatePath("/admin/member-types");
  redirect("/admin/member-types");
}

// --- Admin: member records ------------------------------------------------------------

const memberSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, "请填写姓名").max(100),
  organization: optionalText(200),
  title: optionalText(100),
  researchField: optionalText(200),
  email: z.union([z.literal(""), z.string().trim().email("邮箱格式不正确")]).optional(),
  phone: optionalText(30),
  memberTypeId: z.string().min(1, "请选择会员类型"),
  branchId: z.string().optional(),
  status: z.enum(["active", "expired", "suspended", "resigned"]),
  validFrom: dateOnly.optional(),
  validUntil: dateOnly.optional(),
  remark: optionalText(500),
  bindUserEmail: z
    .union([z.literal(""), z.string().trim().email("绑定账号邮箱格式不正确")])
    .optional(),
});

export async function saveMember(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireAdmin("members.edit");
  const parsed = memberSchema.safeParse({
    id: field(formData, "id"),
    name: field(formData, "name"),
    organization: field(formData, "organization"),
    title: field(formData, "title"),
    researchField: field(formData, "researchField"),
    email: field(formData, "email"),
    phone: field(formData, "phone"),
    memberTypeId: field(formData, "memberTypeId"),
    branchId: field(formData, "branchId"),
    status: field(formData, "status"),
    validFrom: field(formData, "validFrom"),
    validUntil: field(formData, "validUntil"),
    remark: field(formData, "remark"),
    bindUserEmail: field(formData, "bindUserEmail").trim(),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "输入有误" };
  const data = parsed.data;

  const db = getDb();
  try {
    const existingRows = await db
      .select({ id: member.id, userId: member.userId })
      .from(member)
      .where(eq(member.id, data.id));
    const existing = existingRows[0];
    if (!existing) return { error: "会员不存在" };

    let bindUserId: string | null = null;
    if (data.bindUserEmail) {
      if (existing.userId) return { error: "该会员档案已绑定登录账号" };
      const candidates = await db
        .select({ id: user.id })
        .from(user)
        .leftJoin(member, eq(member.userId, user.id))
        .where(and(eq(user.email, data.bindUserEmail), isNull(member.id)))
        .limit(1);
      const candidate = candidates[0];
      if (!candidate) {
        return {
          error: "未找到可绑定的账号：该邮箱需已注册，且尚未关联其他会员档案",
        };
      }
      bindUserId = candidate.id;
    }

    await db
      .update(member)
      .set({
        ...(bindUserId ? { userId: bindUserId } : {}),
        name: data.name,
        organization: nullable(data.organization),
        title: nullable(data.title),
        researchField: nullable(data.researchField),
        email: nullable(data.email),
        phone: nullable(data.phone),
        memberTypeId: data.memberTypeId,
        branchId: nullable(data.branchId),
        status: data.status,
        validFrom: nullable(data.validFrom),
        validUntil: nullable(data.validUntil),
        remark: nullable(data.remark),
        updatedAt: new Date(),
      })
      .where(eq(member.id, data.id));

    await writeAudit({
      actorId: session.user.id,
      action: "member.update",
      targetType: "member",
      targetId: data.id,
      diff: {
        name: data.name,
        status: data.status,
        validUntil: data.validUntil ?? null,
        bound: bindUserId ? data.bindUserEmail : null,
      },
    });
  } catch {
    return { error: "保存失败，请稍后重试" };
  }

  revalidatePath("/admin/members");
  revalidatePath("/member");
  redirect("/admin/members");
}

// --- Member portal: self-service profile -------------------------------------------

const ownProfileSchema = z.object({
  name: z.string().trim().min(1, "请填写姓名").max(100, "姓名过长"),
  organization: optionalText(200),
  title: optionalText(100),
  researchField: optionalText(200),
  email: z.union([z.literal(""), z.string().trim().email("邮箱格式不正确")]).optional(),
  phone: optionalText(30),
});

export async function updateOwnProfile(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const sessionUser = await requireUser();
  const parsed = ownProfileSchema.safeParse({
    name: field(formData, "name"),
    organization: field(formData, "organization"),
    title: field(formData, "title"),
    researchField: field(formData, "researchField"),
    email: field(formData, "email"),
    phone: field(formData, "phone"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "输入有误" };
  const data = parsed.data;

  const db = getDb();
  const rows = await db
    .select({ id: member.id })
    .from(member)
    .where(eq(member.userId, sessionUser.id));
  const record = rows[0];
  if (!record) return { error: "未找到会员档案，请先提交入会申请。" };

  try {
    await db
      .update(member)
      .set({
        name: data.name,
        organization: nullable(data.organization),
        title: nullable(data.title),
        researchField: nullable(data.researchField),
        email: nullable(data.email),
        phone: nullable(data.phone),
        updatedAt: new Date(),
      })
      .where(eq(member.id, record.id));

    await writeAudit({
      actorId: sessionUser.id,
      action: "member.self_update",
      targetType: "member",
      targetId: record.id,
      diff: { name: data.name, email: data.email ?? null },
    });
  } catch {
    return { error: "保存失败，请稍后重试" };
  }

  revalidatePath("/member");
  revalidatePath("/member/profile");
  redirect("/member?updated=profile");
}

// --- Member portal: supporting attachments -----------------------------------------

const MAX_OWN_ATTACHMENTS = 5;

export async function uploadOwnAttachmentAction(formData: FormData): Promise<void> {
  const sessionUser = await requireUser();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) redirect("/member/profile?error=attachment_file");
  const label = field(formData, "label").trim().slice(0, 80) || "证明材料";

  const db = getDb();
  const memberRows = await db
    .select({ id: member.id })
    .from(member)
    .where(eq(member.userId, sessionUser.id));
  const record = memberRows[0];
  if (!record) redirect("/member");

  const [existing] = await db
    .select({ value: count() })
    .from(memberAttachment)
    .where(eq(memberAttachment.userId, sessionUser.id));
  if ((existing?.value ?? 0) >= MAX_OWN_ATTACHMENTS) {
    redirect("/member/profile?error=attachment_limit");
  }

  const stored = await storeAttachmentUpload(file, sessionUser.id);
  if (!stored.ok) redirect("/member/profile?error=attachment_file");

  await db.insert(memberAttachment).values({
    id: randomUUID(),
    userId: sessionUser.id,
    memberId: record.id,
    mediaId: stored.media.id,
    label,
  });
  await writeAudit({
    actorId: sessionUser.id,
    action: "member.attachment_upload",
    targetType: "member",
    targetId: record.id,
    diff: { filename: stored.media.filename, label },
  });

  revalidatePath("/member/profile");
  redirect("/member/profile?updated=attachment");
}

export async function deleteOwnAttachmentAction(formData: FormData): Promise<void> {
  const sessionUser = await requireUser();
  const id = field(formData, "id");
  if (!id) redirect("/member/profile");

  const db = getDb();
  const rows = await db
    .select({ id: memberAttachment.id, mediaId: memberAttachment.mediaId, userId: memberAttachment.userId })
    .from(memberAttachment)
    .where(eq(memberAttachment.id, id));
  const attachment = rows[0];
  if (!attachment || attachment.userId !== sessionUser.id) redirect("/member/profile");

  await discardMedia(attachment.mediaId);
  await writeAudit({
    actorId: sessionUser.id,
    action: "member.attachment_delete",
    targetType: "member",
    targetId: attachment.id,
    diff: null,
  });

  revalidatePath("/member/profile");
  redirect("/member/profile?updated=attachment_deleted");
}

