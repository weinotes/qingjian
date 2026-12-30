/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";

import {
  activity,
  activityRegistration,
  and,
  count,
  decideRegistrationStatus,
  eq,
  getActivityRegistrationFields,
  inArray,
  isRegistrationWindowOpen,
  member,
  sql,
  user,
  validateActivityRegistrationData,
} from "@qingjian/core";

import { getDb } from "@/lib/db";

export type ActivityRegistrationMode = "public" | "admin";

export type ActivityRegistrationFailureCode =
  | "not_found"
  | "window_closed"
  | "member_only"
  | "already_registered"
  | "full"
  | "invalid_form"
  | "failed";

export type ActivityRegistrationResult =
  | {
      ok: true;
      status: "pending_payment" | "confirmed" | "waitlisted";
      formData: Record<string, string>;
      activity: typeof activity.$inferSelect;
      targetUser: { id: string; name: string; email: string };
    }
  | {
      ok: false;
      code: ActivityRegistrationFailureCode;
      message: string;
    };

function failure(
  code: ActivityRegistrationFailureCode,
  message: string,
): Extract<ActivityRegistrationResult, { ok: false }> {
  return { ok: false, code, message };
}

function todayShanghai(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
}

export function readActivityFormValues(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [name, value] of formData.entries()) {
    if (name.startsWith("field_") && typeof value === "string") {
      values[name.slice("field_".length)] = value;
    }
  }
  return values;
}

export async function registerActivityForUser(input: {
  activityId: string;
  targetUserId: string;
  formValues: Record<string, unknown>;
  mode: ActivityRegistrationMode;
}): Promise<ActivityRegistrationResult> {
  return getDb().transaction(async (tx) => {
    // Serialize capacity checks per activity so concurrent submissions cannot overbook it.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${input.activityId})::bigint)`);

    const actRows = await tx.select().from(activity).where(eq(activity.id, input.activityId));
    const act = actRows[0];
    if (!act) return failure("not_found", "活动不存在");

    if (input.mode === "public") {
      const open = isRegistrationWindowOpen({
        status: act.status,
        registrationStartAt: act.registrationStartAt,
        registrationEndAt: act.registrationEndAt,
      });
      if (!open) return failure("window_closed", "当前不在报名时间内");
    } else if (!["published", "registration_closed"].includes(act.status)) {
      return failure("window_closed", "只有已发布或报名截止的活动支持后台代报名");
    }

    const targetRows = await tx
      .select({ id: user.id, name: user.name, email: user.email })
      .from(user)
      .where(eq(user.id, input.targetUserId));
    const targetUser = targetRows[0];
    if (!targetUser) return failure("not_found", "报名账号不存在");

    if (act.memberOnly) {
      const memberRows = await tx.select().from(member).where(eq(member.userId, targetUser.id));
      const record = memberRows[0];
      const active =
        record &&
        record.status === "active" &&
        record.validUntil !== null &&
        record.validUntil >= todayShanghai();
      if (!active) {
        return failure("member_only", "该活动仅限有效会员，报名账号当前不具备会员资格");
      }
    }

    const fields = getActivityRegistrationFields(act.formSchema);
    const validated = validateActivityRegistrationData(fields, input.formValues);
    if (validated.error || !validated.data) {
      return failure("invalid_form", validated.error ?? "报名表单填写有误");
    }

    const existingRows = await tx
      .select()
      .from(activityRegistration)
      .where(
        and(
          eq(activityRegistration.activityId, act.id),
          eq(activityRegistration.userId, targetUser.id),
        ),
      );
    const existing = existingRows[0];
    if (existing && existing.status !== "cancelled") {
      return failure("already_registered", "该账号已报名此活动");
    }

    const confirmedRows = await tx
      .select({ value: count() })
      .from(activityRegistration)
      .where(
        and(
          eq(activityRegistration.activityId, act.id),
          inArray(activityRegistration.status, ["pending_payment", "confirmed", "attended"]),
        ),
      );
    const decision = decideRegistrationStatus({
      confirmedCount: confirmedRows[0]?.value ?? 0,
      capacity: act.capacity,
      waitlistEnabled: act.waitlistEnabled,
    });
    if (decision === "full") {
      return failure("full", "名额已满，且未开启候补");
    }
    const status: "pending_payment" | "confirmed" | "waitlisted" =
      decision === "confirmed" && act.feeAmount > 0 ? "pending_payment" : decision;

    try {
      if (existing) {
        await tx
          .update(activityRegistration)
          .set({ status, formData: validated.data, updatedAt: new Date() })
          .where(eq(activityRegistration.id, existing.id));
      } else {
        await tx.insert(activityRegistration).values({
          id: randomUUID(),
          activityId: act.id,
          userId: targetUser.id,
          formData: validated.data,
          status,
        });
      }
    } catch {
      return failure("failed", "报名失败，请稍后重试");
    }

    return {
      ok: true,
      status,
      formData: validated.data,
      activity: act,
      targetUser,
    };
  });
}
