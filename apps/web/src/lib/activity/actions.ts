/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { ActionState } from "@/lib/admin/action-state";
import { writeAudit } from "@/lib/audit";
import { notifyUser } from "@/lib/notify";
import { emitWebhook } from "@/lib/webhooks";
import { requireUser } from "@/lib/session";

import { readActivityFormValues, registerActivityForUser } from "./registration-service";
import { ensureActivityFeeOrder } from "./fee";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function registerActivity(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const activityId = field(formData, "activityId").trim();
  if (!activityId) return { error: "活动参数无效" };

  let result;
  try {
    result = await registerActivityForUser({
      activityId,
      targetUserId: user.id,
      formValues: readActivityFormValues(formData),
      mode: "public",
    });
  } catch {
    return { error: "报名失败，请稍后重试" };
  }
  if (!result.ok) return { error: result.message };

  const { activity: act, status: decision, formData: formDataSnapshot } = result;
  const feeOrder =
    decision !== "waitlisted"
      ? await ensureActivityFeeOrder({
          activityId: act.id,
          title: act.title,
          feeAmount: act.feeAmount,
          userId: user.id,
        })
      : null;

  await writeAudit({
    actorId: user.id,
    action: "activity.registration_created",
    targetType: "activity",
    targetId: act.id,
    diff: {
      status: decision,
      name: formDataSnapshot.name ?? result.targetUser.name,
      mode: "public",
      feeOrderNo: feeOrder?.orderNo ?? null,
    },
  });

  await notifyUser({
    userId: user.id,
    email: result.targetUser.email,
    type: "activity.registration",
    title:
      decision === "waitlisted"
        ? "活动已进入候补名单"
        : feeOrder
          ? "活动报名已提交，请完成缴费"
          : "活动报名成功",
    body:
      decision === "waitlisted"
        ? `「${act.title}」名额已满，您已进入候补名单，如有名额空出将按报名顺序递补。`
        : feeOrder
          ? `您已报名「${act.title}」，需要缴纳报名费 ¥${(feeOrder.amount / 100).toFixed(2)}。请前往会员中心完成缴费，缴费确认后名额方为保留。`
          : `您已成功报名「${act.title}」。请留意活动时间与地点安排。`,
    link: feeOrder ? `/member/orders/${feeOrder.id}` : `/activities/${act.slug}`,
  });
  await emitWebhook("activity.registration", {
    activityId: act.id,
    activitySlug: act.slug,
    status: decision,
    userId: user.id,
  });

  revalidatePath(`/activities/${act.slug}`);
  revalidatePath(`/admin/activities/${act.id}/registrations`);
  revalidatePath("/member");
  redirect(feeOrder ? `/member/orders/${feeOrder.id}?created=event` : `/activities/${act.slug}?registered=${decision}`);
}
