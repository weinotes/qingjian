"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  and,
  count,
  eq,
  formatMemberNo,
  member,
  membershipApplication,
  memberType,
  parseYuanToFen,
  user,
} from "@qingjian/core";

import type { ActionState } from "@/lib/admin/action-state";
import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { notifyUser } from "@/lib/notify";
import { requireAdmin, requireUser } from "@/lib/session";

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

const applicationSchema = z.object({
  memberTypeId: z.string().min(1, "请选择会员类型"),
  name: z.string().trim().min(1, "请填写姓名").max(100),
  organization: optionalText(200),
  title: optionalText(100),
  researchField: optionalText(200),
  phone: z.string().trim().max(30).optional(),
  email: z.union([z.literal(""), z.string().trim().email("邮箱格式不正确")]).optional(),
});

export async function submitApplication(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const sessionUser = await requireUser();
  const parsed = applicationSchema.safeParse({
    memberTypeId: field(formData, "memberTypeId"),
    name: field(formData, "name"),
    organization: field(formData, "organization"),
    title: field(formData, "title"),
    researchField: field(formData, "researchField"),
    phone: field(formData, "phone"),
    email: field(formData, "email"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "输入有误" };
  const data = parsed.data;

  const db = getDb();
  try {
    const typeRows = await db
      .select({ id: memberType.id, isActive: memberType.isActive })
      .from(memberType)
      .where(eq(memberType.id, data.memberTypeId));
    if (!typeRows[0] || !typeRows[0].isActive) {
      return { error: "所选会员类型不可申请" };
    }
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
          eq(membershipApplication.memberTypeId, data.memberTypeId),
          eq(membershipApplication.status, "submitted"),
        ),
      );
    if (pending[0]) return { error: "您已提交过该类型的入会申请，请等待审核" };

    await db.insert(membershipApplication).values({
      id: randomUUID(),
      userId: sessionUser.id,
      memberTypeId: data.memberTypeId,
      formData: {
        name: data.name,
        organization: data.organization ?? "",
        title: data.title ?? "",
        researchField: data.researchField ?? "",
        phone: data.phone ?? "",
        email: data.email ?? sessionUser.email,
      },
      status: "submitted",
    });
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

  const existingMember = await db
    .select({ id: member.id })
    .from(member)
    .where(eq(member.userId, application.userId));
  const form = (application.formData ?? {}) as Record<string, string | undefined>;
  const userRows = await db
    .select({ name: user.name, email: user.email })
    .from(user)
    .where(eq(user.id, application.userId));
  const applicant = userRows[0];
  let generatedMemberNo: string | null = null;

  if (!existingMember[0]) {
    const fallbackName = form.name ?? applicant?.name ?? "会员";
    const [totals] = await db.select({ value: count() }).from(member);
    const sequence = (totals?.value ?? 0) + 1;
    const year = Number(todayShanghai().slice(0, 4));
    generatedMemberNo = formatMemberNo(sequence, year);

    await db.insert(member).values({
      id: randomUUID(),
      userId: application.userId,
      memberNo: generatedMemberNo,
      memberTypeId: application.memberTypeId,
      name: fallbackName,
      organization: nullable(form.organization),
      title: nullable(form.title),
      researchField: nullable(form.researchField),
      phone: nullable(form.phone),
      email: nullable(form.email),
      status: "active",
      joinedAt: todayShanghai(),
    });
  }

  await db
    .update(membershipApplication)
    .set({
      status: "approved",
      reviewerId: session.user.id,
      reviewedAt: new Date(),
      reviewComment: nullable(field(formData, "comment")),
      updatedAt: new Date(),
    })
    .where(eq(membershipApplication.id, application.id));

  await writeAudit({
    actorId: session.user.id,
    action: "membership.approve",
    targetType: "membership_application",
    targetId: application.id,
    diff: { userId: application.userId, memberTypeId: application.memberTypeId },
  });

  await notifyUser({
    userId: application.userId,
    email: nullable(form.email) ?? applicant?.email ?? null,
    type: "membership.approved",
    title: "入会申请已通过",
    body: `恭喜！您的入会申请已通过审核${generatedMemberNo ? `，会员编号：${generatedMemberNo}` : ""}。请前往会员中心查看会员档案并办理会费缴纳。`,
    link: "/member",
  });

  revalidatePath("/admin/members/applications");
  revalidatePath("/admin/members");
  revalidatePath("/member");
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
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "输入有误" };
  const data = parsed.data;
  const feeAmount = parseYuanToFen(data.feeYuan);
  if (feeAmount === null) return { error: "会费金额格式不正确（最多两位小数）" };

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
      updatedAt: new Date(),
    };
    if (data.id) {
      await db.update(memberType).set(values).where(eq(memberType.id, data.id));
    } else {
      await db.insert(memberType).values({ id, ...values, formSchema: {} });
    }
    await writeAudit({
      actorId: session.user.id,
      action: data.id ? "member_type.update" : "member_type.create",
      targetType: "member_type",
      targetId: id,
      diff: { name: data.name, code: data.code, feeAmount },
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
  status: z.enum(["active", "expired", "suspended", "resigned"]),
  validFrom: dateOnly.optional(),
  validUntil: dateOnly.optional(),
  remark: optionalText(500),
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
    status: field(formData, "status"),
    validFrom: field(formData, "validFrom"),
    validUntil: field(formData, "validUntil"),
    remark: field(formData, "remark"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "输入有误" };
  const data = parsed.data;

  const db = getDb();
  try {
    const existing = await db.select({ id: member.id }).from(member).where(eq(member.id, data.id));
    if (!existing[0]) return { error: "会员不存在" };

    await db
      .update(member)
      .set({
        name: data.name,
        organization: nullable(data.organization),
        title: nullable(data.title),
        researchField: nullable(data.researchField),
        email: nullable(data.email),
        phone: nullable(data.phone),
        memberTypeId: data.memberTypeId,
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
      diff: { name: data.name, status: data.status, validUntil: data.validUntil ?? null },
    });
  } catch {
    return { error: "保存失败，请稍后重试" };
  }

  revalidatePath("/admin/members");
  revalidatePath("/member");
  redirect("/admin/members");
}
