"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { sql, user } from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { notifyUser } from "@/lib/notify";
import { requireAdmin } from "@/lib/session";
import {
  readActivityFormValues,
  registerActivityForUser,
} from "@/lib/activity/registration-service";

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
    },
  });

  await notifyUser({
    userId: result.targetUser.id,
    email: result.targetUser.email,
    type: "activity.registration",
    title: result.status === "confirmed" ? "秘书处已为您报名活动" : "秘书处已将您加入活动候补",
    body:
      result.status === "confirmed"
        ? `秘书处已代您报名「${result.activity.title}」。请留意活动时间与地点安排。`
        : `「${result.activity.title}」名额已满，秘书处已将您加入候补名单。`,
    link: `/activities/${result.activity.slug}`,
  });

  revalidatePath(`/activities/${result.activity.slug}`);
  revalidatePath(basePath);
  revalidatePath("/member");
  redirect(`${basePath}?ok=proxy_registered`);
}
