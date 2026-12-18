"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  activity,
  activityRegistration,
  and,
  count,
  decideRegistrationStatus,
  eq,
  inArray,
  isRegistrationWindowOpen,
  member,
} from "@qingjian/core";

import type { ActionState } from "@/lib/admin/action-state";
import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { notifyUser } from "@/lib/notify";
import { requireUser } from "@/lib/session";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function todayShanghai(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
}

const registrationSchema = z.object({
  activityId: z.string().min(1),
  name: z.string().trim().min(1, "请填写姓名").max(100),
  phone: z.string().trim().max(30).optional(),
  organization: z.string().trim().max(200).optional(),
  remark: z.string().trim().max(500).optional(),
});

export async function registerActivity(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = registrationSchema.safeParse({
    activityId: field(formData, "activityId"),
    name: field(formData, "name"),
    phone: field(formData, "phone"),
    organization: field(formData, "organization"),
    remark: field(formData, "remark"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "输入有误" };
  const data = parsed.data;
  const db = getDb();

  const actRows = await db.select().from(activity).where(eq(activity.id, data.activityId));
  const act = actRows[0];
  if (!act) return { error: "活动不存在" };
  const windowOpen = isRegistrationWindowOpen({
    status: act.status,
    registrationStartAt: act.registrationStartAt,
    registrationEndAt: act.registrationEndAt,
  });
  if (!windowOpen) return { error: "当前不在报名时间内" };

  if (act.memberOnly) {
    const memberRows = await db.select().from(member).where(eq(member.userId, user.id));
    const record = memberRows[0];
    const active =
      record &&
      record.status === "active" &&
      record.validUntil !== null &&
      record.validUntil >= todayShanghai();
    if (!active) {
      return { error: "该活动仅限有效会员报名，请先完成入会并缴纳会费" };
    }
  }

  const existingRows = await db
    .select()
    .from(activityRegistration)
    .where(
      and(
        eq(activityRegistration.activityId, act.id),
        eq(activityRegistration.userId, user.id),
      ),
    );
  const existing = existingRows[0];
  if (existing && existing.status !== "cancelled") {
    return { error: "您已报名该活动" };
  }

  const confirmedRows = await db
    .select({ value: count() })
    .from(activityRegistration)
    .where(
      and(
        eq(activityRegistration.activityId, act.id),
        inArray(activityRegistration.status, ["confirmed", "attended"]),
      ),
    );
  const decision = decideRegistrationStatus({
    confirmedCount: confirmedRows[0]?.value ?? 0,
    capacity: act.capacity,
    waitlistEnabled: act.waitlistEnabled,
  });
  if (decision === "full") {
    return { error: "名额已满，且未开启候补" };
  }

  const formDataSnapshot = {
    name: data.name,
    phone: data.phone ?? "",
    organization: data.organization ?? "",
    remark: data.remark ?? "",
  };

  try {
    if (existing) {
      await db
        .update(activityRegistration)
        .set({ status: decision, formData: formDataSnapshot, updatedAt: new Date() })
        .where(eq(activityRegistration.id, existing.id));
    } else {
      await db.insert(activityRegistration).values({
        id: randomUUID(),
        activityId: act.id,
        userId: user.id,
        formData: formDataSnapshot,
        status: decision,
      });
    }
    await writeAudit({
      actorId: user.id,
      action: "activity.registration_created",
      targetType: "activity",
      targetId: act.id,
      diff: { status: decision, name: data.name },
    });
  } catch {
    return { error: "报名失败，请稍后重试" };
  }

  await notifyUser({
    userId: user.id,
    email: user.email,
    type: "activity.registration",
    title: decision === "confirmed" ? "活动报名成功" : "活动已进入候补名单",
    body:
      decision === "confirmed"
        ? `您已成功报名「${act.title}」。请留意活动时间与地点安排。`
        : `「${act.title}」名额已满，您已进入候补名单，如有名额空出将按报名顺序递补。`,
    link: `/activities/${act.slug}`,
  });

  revalidatePath(`/activities/${act.slug}`);
  revalidatePath(`/admin/activities/${act.id}/registrations`);
  revalidatePath("/member");
  redirect(`/activities/${act.slug}?registered=${decision}`);
}
