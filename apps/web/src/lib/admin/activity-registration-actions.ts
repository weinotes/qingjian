/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { activityRegistration, and, eq, sql, user } from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { notifyUser } from "@/lib/notify";
import { emitWebhook } from "@/lib/webhooks";
import { requireAdmin } from "@/lib/session";
import {
  readActivityFormValues,
  registerActivityForUser,
} from "@/lib/activity/registration-service";
import { ensureActivityFeeOrder } from "@/lib/activity/fee";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function registerActivityOnBehalfAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("activities.manage");
  const activityId = field(formData, "activityId").trim();
  const email = field(formData, "accountEmail").trim().toLowerCase();
  const basePath = `/admin/activities/${activityId}/registrations`;
  if (!activityId || !email) redirect("/admin/activities");

  const targetRows = await getDb()
    .select({ id: user.id })
    .from(user)
    .where(sql`lower(${user.email}) = ${email}`)
    .limit(1);
  const targetUser = targetRows[0];
  if (!targetUser) redirect(`${basePath}?error=email_not_found`);

  let result;
  try {
    result = await registerActivityForUser({
      activityId,
      targetUserId: targetUser.id,
      formValues: readActivityFormValues(formData),
      mode: "admin",
    });
  } catch {
    redirect(`${basePath}?error=failed`);
  }
  if (!result.ok) redirect(`${basePath}?error=${result.code}`);

  const feeOrder =
    result.status !== "waitlisted"
      ? await ensureActivityFeeOrder({
          activityId: result.activity.id,
          title: result.activity.title,
          feeAmount: result.activity.feeAmount,
          userId: result.targetUser.id,
        })
      : null;

  await writeAudit({
    actorId: session.user.id,
    action: "activity.registration_created",
    targetType: "activity",
    targetId: result.activity.id,
    diff: {
      status: result.status,
      name: result.formData.name ?? result.targetUser.name,
      email: result.targetUser.email,
      mode: "admin_proxy",
      feeOrderNo: feeOrder?.orderNo ?? null,
    },
  });

  await notifyUser({
    userId: result.targetUser.id,
    email: result.targetUser.email,
    type: "activity.registration",
    title:
      result.status === "waitlisted"
        ? "秘书处已将您加入活动候补"
        : feeOrder
          ? "秘书处已为您报名活动，请完成缴费"
          : "秘书处已为您报名活动",
    body:
      result.status === "waitlisted"
        ? `「${result.activity.title}」名额已满，秘书处已将您加入候补名单。`
        : feeOrder
          ? `秘书处已代您报名「${result.activity.title}」，需缴纳报名费 ¥${(feeOrder.amount / 100).toFixed(2)}，请前往会员中心完成缴费，缴费确认后名额方为保留。`
          : `秘书处已代您报名「${result.activity.title}」。请留意活动时间与地点安排。`,
    link: feeOrder ? `/member/orders/${feeOrder.id}` : `/activities/${result.activity.slug}`,
  });
  await emitWebhook("activity.registration", {
    activityId: result.activity.id,
    activitySlug: result.activity.slug,
    status: result.status,
    userId: result.targetUser.id,
    mode: "admin_proxy",
  });

  revalidatePath(`/activities/${result.activity.slug}`);
  revalidatePath(basePath);
  revalidatePath("/member");
  redirect(`${basePath}?ok=proxy_registered`);
}

export async function checkInRegistrationAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("activities.manage");
  const activityId = field(formData, "activityId").trim();
  const registrationId = field(formData, "registrationId").trim();
  const mode = field(formData, "mode") === "undo" ? "undo" : "in";
  const basePath = `/admin/activities/${activityId}/registrations`;
  if (!activityId || !registrationId) redirect("/admin/activities");

  const db = getDb();
  const rows = await db
    .select()
    .from(activityRegistration)
    .where(
      and(
        eq(activityRegistration.id, registrationId),
        eq(activityRegistration.activityId, activityId),
      ),
    );
  const registration = rows[0];
  if (!registration) redirect(basePath);

  const now = new Date();
  if (mode === "undo") {
    if (registration.status !== "attended") redirect(basePath);
    await db
      .update(activityRegistration)
      .set({ status: "confirmed", checkedInAt: null, updatedAt: now })
      .where(eq(activityRegistration.id, registration.id));
    await writeAudit({
      actorId: session.user.id,
      action: "activity.checkin_undo",
      targetType: "activity_registration",
      targetId: registration.id,
      diff: { activityId },
    });
  } else {
    if (registration.status !== "confirmed") redirect(`${basePath}?error=checkin_state`);
    await db
      .update(activityRegistration)
      .set({ status: "attended", checkedInAt: now, updatedAt: now })
      .where(eq(activityRegistration.id, registration.id));
    await writeAudit({
      actorId: session.user.id,
      action: "activity.checkin",
      targetType: "activity_registration",
      targetId: registration.id,
      diff: { activityId },
    });
  }

  revalidatePath(basePath);
  revalidatePath("/member");
  redirect(`${basePath}?ok=${mode === "undo" ? "checkin_undo" : "checked_in"}`);
}
