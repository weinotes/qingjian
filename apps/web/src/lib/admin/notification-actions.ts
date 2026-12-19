/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { eq, NOTIFICATION_TYPES, notificationTemplate } from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function saveNotificationTemplateAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("notifications.send");
  const type = field(formData, "type").trim();
  if (!(NOTIFICATION_TYPES as readonly string[]).includes(type)) {
    redirect("/admin/notifications?error=type");
  }
  const titleTemplate = field(formData, "titleTemplate").trim();
  const bodyTemplate = field(formData, "bodyTemplate").trim();
  if (titleTemplate.length > 200 || bodyTemplate.length > 2000) {
    redirect("/admin/notifications?error=length");
  }

  const db = getDb();
  if (!titleTemplate && !bodyTemplate) {
    await db.delete(notificationTemplate).where(eq(notificationTemplate.type, type));
  } else {
    const now = new Date();
    await db
      .insert(notificationTemplate)
      .values({ type, titleTemplate, bodyTemplate, updatedBy: session.user.id, updatedAt: now })
      .onConflictDoUpdate({
        target: notificationTemplate.type,
        set: { titleTemplate, bodyTemplate, updatedBy: session.user.id, updatedAt: now },
      });
  }

  await writeAudit({
    actorId: session.user.id,
    action: "notification.template_save",
    targetType: "notification_template",
    targetId: type,
    diff: { titleTemplate: titleTemplate || null, bodyTemplate: bodyTemplate || null },
  });

  revalidatePath("/admin/notifications");
  redirect("/admin/notifications?ok=saved");
}
