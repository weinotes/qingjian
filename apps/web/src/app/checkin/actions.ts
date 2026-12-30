/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { activity, activityRegistration, and, eq } from "@qingjian/core";

import { isCheckinWindowOpen, verifyCheckinToken } from "@/lib/activity/checkin";
import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function checkinPath(activityId: string, result: string): string {
  return `/checkin?${new URLSearchParams({ activity: activityId, result }).toString()}`;
}

export async function confirmCheckinAction(formData: FormData): Promise<void> {
  const activityId = field(formData, "activityId").trim();
  const token = field(formData, "token").trim();
  if (!activityId || !verifyCheckinToken(activityId, token)) {
    redirect("/checkin?result=invalid");
  }

  const next = new URLSearchParams({ activity: activityId, token }).toString();
  const user = await requireUser(`/checkin?${next}`);

  const db = getDb();
  const actRows = await db.select().from(activity).where(eq(activity.id, activityId));
  const act = actRows[0];
  if (!act) redirect(checkinPath(activityId, "activity_missing"));
  if (act.status === "draft" || act.status === "cancelled") {
    redirect(checkinPath(activityId, "activity_closed"));
  }
  if (!isCheckinWindowOpen({ startAt: act.startAt, endAt: act.endAt })) {
    redirect(checkinPath(activityId, "outside_window"));
  }

  const registrationRows = await db
    .select()
    .from(activityRegistration)
    .where(
      and(
        eq(activityRegistration.activityId, act.id),
        eq(activityRegistration.userId, user.id),
      ),
    );
  const registration = registrationRows[0];
  if (!registration || registration.status === "cancelled") {
    redirect(checkinPath(activityId, "not_registered"));
  }
  if (registration.status === "waitlisted" || registration.status === "pending_payment") {
    redirect(checkinPath(activityId, "not_confirmed"));
  }
  if (registration.status === "attended") {
    redirect(checkinPath(activityId, "already"));
  }

  const now = new Date();
  const updated = await db
    .update(activityRegistration)
    .set({ status: "attended", checkedInAt: now, updatedAt: now })
    .where(
      and(
        eq(activityRegistration.id, registration.id),
        eq(activityRegistration.status, "confirmed"),
      ),
    )
    .returning({ id: activityRegistration.id });
  if (updated.length === 0) {
    redirect(checkinPath(activityId, "already"));
  }

  await writeAudit({
    actorId: user.id,
    action: "activity.checkin",
    targetType: "activity_registration",
    targetId: registration.id,
    diff: { activityId: act.id, mode: "qr_self" },
  });
  revalidatePath(`/activities/${act.slug}`);
  revalidatePath(`/admin/activities/${act.id}/registrations`);
  revalidatePath("/member");
  redirect(checkinPath(activityId, "done"));
}
