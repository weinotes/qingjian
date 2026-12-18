import { randomUUID } from "node:crypto";

import {
  notification,
  sendEmailIfConfigured,
  type NotificationType,
} from "@qingjian/core";

import { getDb } from "./db";

export interface NotifyUserInput {
  userId: string;
  email?: string | null;
  type: NotificationType;
  title: string;
  body?: string;
  link?: string | null;
  dedupeKey?: string | null;
  emailSubject?: string;
}

/**
 * Creates an in-app notification and, when the user has an email and SMTP is
 * configured, mirrors it by email. Failures are logged but never block the
 * surrounding business action.
 */
export async function notifyUser(input: NotifyUserInput): Promise<boolean> {
  let created = false;
  try {
    const rows = await getDb()
      .insert(notification)
      .values({
        id: randomUUID(),
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.body ?? "",
        link: input.link ?? null,
        dedupeKey: input.dedupeKey ?? null,
      })
      .onConflictDoNothing()
      .returning({ id: notification.id });
    created = rows.length > 0;
  } catch (error) {
    console.error("Create notification failed", error);
    return false;
  }

  if (created && input.email) {
    const base = (process.env.PUBLIC_BASE_URL ?? "").replace(/\/+$/, "");
    const linkLine = input.link ? `查看详情：${base}${input.link}` : "";
    const text = [input.title, input.body ?? "", linkLine]
      .filter((part) => part.length > 0)
      .join("\n\n");
    try {
      await sendEmailIfConfigured({
        to: input.email,
        subject: input.emailSubject ?? input.title,
        text,
      });
    } catch (error) {
      console.error("Send notification email failed", error);
    }
  }

  return created;
}
