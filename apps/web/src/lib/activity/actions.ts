"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { ActionState } from "@/lib/admin/action-state";
import { writeAudit } from "@/lib/audit";
import { notifyUser } from "@/lib/notify";
import { requireUser } from "@/lib/session";

import { readActivityFormValues, registerActivityForUser } from "./registration-service";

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
  await writeAudit({
    actorId: user.id,
    action: "activity.registration_created",
    targetType: "activity",
    targetId: act.id,
    diff: {
      status: decision,
      name: formDataSnapshot.name ?? result.targetUser.name,
      mode: "public",
    },
  });

  await notifyUser({
    userId: user.id,
    email: result.targetUser.email,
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
