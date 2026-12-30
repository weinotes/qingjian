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
  activity,
  activityRegistration,
  and,
  asc,
  buildFallbackSlug,
  eq,
  feeOrder,
  getActivityRegistrationFields,
  isValidSlug,
  parseYuanToFen,
  sql,
  slugifyAscii,
  user,
  validateActivityRegistrationFields,
} from "@qingjian/core";

import type { ActionState } from "@/lib/admin/action-state";
import { ensureActivityFeeOrder } from "@/lib/activity/fee";
import { writeAudit } from "@/lib/audit";
import { parseDateTimeLocal } from "@/lib/datetime";
import { getDb } from "@/lib/db";
import { notifyUser } from "@/lib/notify";
import { requireAdmin } from "@/lib/session";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function nullable(value: string | undefined): string | null {
  return value && value.length > 0 ? value : null;
}

const activitySchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, "请填写活动标题").max(200, "标题过长"),
  slug: z.string().trim().optional(),
  coverMediaId: z.string().optional(),
  summary: z.string().trim().max(500).optional(),
  content: z.string().trim().max(20000).optional(),
  mode: z.enum(["offline", "online", "hybrid"]),
  location: z.string().trim().max(200).optional(),
  startAt: z.string().optional(),
  endAt: z.string().optional(),
  registrationStartAt: z.string().optional(),
  registrationEndAt: z.string().optional(),
  capacity: z.string().optional(),
  waitlistEnabled: z.boolean(),
  memberOnly: z.boolean(),
  feeYuan: z.string().trim().optional(),
  status: z.enum(["draft", "published", "registration_closed", "finished", "cancelled"]),
  formSchema: z.string().optional(),
});

export async function saveActivity(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireAdmin("activities.manage");
  const parsed = activitySchema.safeParse({
    id: field(formData, "id") || undefined,
    title: field(formData, "title"),
    slug: field(formData, "slug"),
    coverMediaId: field(formData, "coverMediaId"),
    summary: field(formData, "summary"),
    content: field(formData, "content"),
    mode: field(formData, "mode") || "offline",
    location: field(formData, "location"),
    startAt: field(formData, "startAt"),
    endAt: field(formData, "endAt"),
    registrationStartAt: field(formData, "registrationStartAt"),
    registrationEndAt: field(formData, "registrationEndAt"),
    capacity: field(formData, "capacity"),
    waitlistEnabled: formData.get("waitlistEnabled") === "on",
    memberOnly: formData.get("memberOnly") === "on",
    feeYuan: field(formData, "feeYuan"),
    status: field(formData, "status") || "draft",
    formSchema: field(formData, "formSchema"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "输入有误" };
  const data = parsed.data;

  let formSchema = { fields: getActivityRegistrationFields(undefined) };
  if ((data.formSchema ?? "").trim()) {
    let decoded: unknown;
    try {
      decoded = JSON.parse(data.formSchema ?? "");
    } catch {
      return { error: "报名表单配置格式无效" };
    }
    const validated = validateActivityRegistrationFields(decoded);
    if (validated.error || !validated.fields) {
      return { error: validated.error ?? "报名表单配置无效" };
    }
    formSchema = { fields: validated.fields };
  }

  let slug: string;
  if ((data.slug ?? "").trim().length > 0) {
    slug = slugifyAscii(data.slug ?? "");
    if (!isValidSlug(slug)) {
      return { error: "Slug 仅支持英文字母、数字与连字符，例如 annual-meeting-2026" };
    }
  } else {
    slug = buildFallbackSlug("activity", randomUUID());
  }

  let capacity: number | null = null;
  if ((data.capacity ?? "").trim().length > 0) {
    const parsedCapacity = Number(data.capacity);
    if (!Number.isInteger(parsedCapacity) || parsedCapacity < 1 || parsedCapacity > 100000) {
      return { error: "人数上限应为正整数，不填表示不限" };
    }
    capacity = parsedCapacity;
  }

  let feeAmount = 0;
  if ((data.feeYuan ?? "").trim().length > 0) {
    const parsedFee = parseYuanToFen(data.feeYuan ?? "");
    if (parsedFee === null) return { error: "报名费格式不正确（元，最多两位小数）" };
    feeAmount = parsedFee;
  }

  const startAt = parseDateTimeLocal(data.startAt ?? "");
  const endAt = parseDateTimeLocal(data.endAt ?? "");
  const registrationStartAt = parseDateTimeLocal(data.registrationStartAt ?? "");
  const registrationEndAt = parseDateTimeLocal(data.registrationEndAt ?? "");
  if ((data.startAt ?? "").trim() && !startAt) return { error: "活动开始时间格式不正确" };
  if ((data.endAt ?? "").trim() && !endAt) return { error: "活动结束时间格式不正确" };
  if ((data.registrationStartAt ?? "").trim() && !registrationStartAt) {
    return { error: "报名开始时间格式不正确" };
  }
  if ((data.registrationEndAt ?? "").trim() && !registrationEndAt) {
    return { error: "报名截止时间格式不正确" };
  }
  if (startAt && endAt && endAt <= startAt) return { error: "活动结束时间应晚于开始时间" };

  const db = getDb();
  let oldSlug: string | null = null;
  try {
    const existingRows = data.id
      ? await db.select().from(activity).where(eq(activity.id, data.id))
      : [];
    const existing = existingRows[0];
    if (data.id && !existing) return { error: "活动不存在或已被删除" };
    oldSlug = existing?.slug ?? null;

    const slugRows = await db.select({ id: activity.id }).from(activity).where(eq(activity.slug, slug));
    if (slugRows[0] && slugRows[0].id !== data.id) return { error: "该 Slug 已被其他活动使用" };

    const id = data.id ?? randomUUID();
    const values = {
      title: data.title,
      slug,
      coverMediaId: nullable(data.coverMediaId),
      summary: nullable(data.summary),
      content: data.content ?? "",
      mode: data.mode,
      location: nullable(data.location),
      startAt,
      endAt,
      registrationStartAt,
      registrationEndAt,
      capacity,
      waitlistEnabled: data.waitlistEnabled,
      memberOnly: data.memberOnly,
      feeAmount,
      formSchema,
      status: data.status,
      createdBy: session.user.id,
      updatedAt: new Date(),
    };

    if (data.id) {
      await db.update(activity).set(values).where(eq(activity.id, data.id));
    } else {
      await db.insert(activity).values({ id, ...values });
    }

    await writeAudit({
      actorId: session.user.id,
      action: data.id ? "activity.update" : "activity.create",
      targetType: "activity",
      targetId: id,
      diff: {
        title: data.title,
        slug,
        status: data.status,
        fieldCount: formSchema.fields.length,
        feeAmount,
      },
    });
  } catch {
    return { error: "保存失败，请稍后重试" };
  }

  revalidatePath("/admin/activities");
  revalidatePath("/activities");
  revalidatePath("/");
  if (oldSlug && oldSlug !== slug) revalidatePath(`/activities/${oldSlug}`);
  revalidatePath(`/activities/${slug}`);
  redirect("/admin/activities");
}

export async function deleteActivityAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("activities.manage");
  const id = field(formData, "id");
  if (!id) redirect("/admin/activities");
  const db = getDb();
  const rows = await db.select().from(activity).where(eq(activity.id, id));
  const existing = rows[0];
  await db.delete(activity).where(eq(activity.id, id));
  await writeAudit({
    actorId: session.user.id,
    action: "activity.delete",
    targetType: "activity",
    targetId: id,
    diff: existing ? { title: existing.title, slug: existing.slug } : null,
  });
  revalidatePath("/admin/activities");
  revalidatePath("/activities");
  if (existing) revalidatePath(`/activities/${existing.slug}`);
  redirect("/admin/activities");
}

export async function cancelRegistrationAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("activities.manage");
  const registrationId = field(formData, "registrationId");
  const activityId = field(formData, "activityId");
  if (!registrationId || !activityId) redirect("/admin/activities");
  const db = getDb();

  const outcome = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${activityId})::bigint)`);
    const actRows = await tx
      .select({
        id: activity.id,
        title: activity.title,
        slug: activity.slug,
        feeAmount: activity.feeAmount,
      })
      .from(activity)
      .where(eq(activity.id, activityId));
    const act = actRows[0];
    if (!act) return { act: null, existing: null, promoted: null };

    const rows = await tx
      .select()
      .from(activityRegistration)
      .where(
        and(
          eq(activityRegistration.id, registrationId),
          eq(activityRegistration.activityId, activityId),
        ),
      );
    const existing = rows[0];
    if (!existing || existing.status === "cancelled") {
      return { act, existing: existing ?? null, promoted: null };
    }

    await tx
      .update(activityRegistration)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(eq(activityRegistration.id, registrationId));

    if (existing.status === "pending_payment" || existing.status === "confirmed") {
      await tx
        .update(feeOrder)
        .set({ status: "cancelled", updatedAt: new Date() })
        .where(
          and(
            eq(feeOrder.activityId, activityId),
            eq(feeOrder.userId, existing.userId),
            eq(feeOrder.purpose, "event"),
            eq(feeOrder.status, "pending"),
          ),
        );
    }

    let promoted: { id: string; userId: string; email: string } | null = null;
    if (existing.status === "pending_payment" || existing.status === "confirmed") {
      const waitlist = await tx
        .select({
          id: activityRegistration.id,
          userId: activityRegistration.userId,
          email: user.email,
        })
        .from(activityRegistration)
        .innerJoin(user, eq(activityRegistration.userId, user.id))
        .where(
          and(
            eq(activityRegistration.activityId, activityId),
            eq(activityRegistration.status, "waitlisted"),
          ),
        )
        .orderBy(asc(activityRegistration.createdAt), asc(activityRegistration.id))
        .limit(1);
      promoted = waitlist[0] ?? null;
      if (promoted) {
        await tx
          .update(activityRegistration)
          .set({
            status: act.feeAmount > 0 ? "pending_payment" : "confirmed",
            updatedAt: new Date(),
          })
          .where(eq(activityRegistration.id, promoted.id));
      }
    }

    return { act, existing, promoted };
  });

  if (outcome.act && outcome.existing) {
    await writeAudit({
      actorId: session.user.id,
      action: "activity.registration_cancelled",
      targetType: "activity_registration",
      targetId: registrationId,
      diff: { activityId },
    });
  }

  if (outcome.act && outcome.promoted) {
    const feeOrder = await ensureActivityFeeOrder({
      activityId: outcome.act.id,
      title: outcome.act.title,
      feeAmount: outcome.act.feeAmount,
      userId: outcome.promoted.userId,
    });
    await writeAudit({
      actorId: session.user.id,
      action: "activity.registration_promoted",
      targetType: "activity_registration",
      targetId: outcome.promoted.id,
      diff: { activityId, promotedFrom: "waitlisted", feeOrderNo: feeOrder?.orderNo ?? null },
    });
    await notifyUser({
      userId: outcome.promoted.userId,
      email: outcome.promoted.email,
      type: "activity.registration",
      title: "活动候补已转为正式报名",
      body: feeOrder
        ? `「${outcome.act.title}」已有名额空出，您已从候补名单转为正式报名，需缴纳报名费 ¥${(feeOrder.amount / 100).toFixed(2)}，请前往会员中心完成缴费，缴费确认后名额方为保留。`
        : `「${outcome.act.title}」已有名额空出，您已从候补名单转为正式报名。`,
      link: feeOrder ? `/member/orders/${feeOrder.id}` : `/activities/${outcome.act.slug}`,
    });
  }

  revalidatePath(`/admin/activities/${activityId}/registrations`);
  revalidatePath("/member");
  if (outcome.act) revalidatePath(`/activities/${outcome.act.slug}`);
  redirect(`/admin/activities/${activityId}/registrations`);
}
