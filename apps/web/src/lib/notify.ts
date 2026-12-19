/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";

import {
  applyNotificationTemplate,
  eq,
  notification,
  notificationTemplate,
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
  let title = input.title;
  let body = input.body ?? "";
  try {
    const tplRows = await getDb()
      .select()
      .from(notificationTemplate)
      .where(eq(notificationTemplate.type, input.type));
    const applied = applyNotificationTemplate(tplRows[0], { title: input.title, body: input.body });
    title = applied.title;
    body = applied.body;
  } catch (error) {
    console.error("Load notification template failed", error);
  }

  try {
    const rows = await getDb()
      .insert(notification)
      .values({
        id: randomUUID(),
        userId: input.userId,
        type: input.type,
        title,
        body,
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
    const text = [title, body, linkLine]
      .filter((part) => part.length > 0)
      .join("\n\n");
    try {
      await sendEmailIfConfigured({
        to: input.email,
        subject: input.emailSubject ?? title,
        text,
      });
    } catch (error) {
      console.error("Send notification email failed", error);
    }
  }

  return created;
}
