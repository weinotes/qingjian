/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { revalidatePath } from "next/cache";

import { and, eq, isNull, notification } from "@qingjian/core";

import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";

export async function markNotificationsReadAction(): Promise<void> {
  const user = await requireUser();
  await getDb()
    .update(notification)
    .set({ readAt: new Date() })
    .where(and(eq(notification.userId, user.id), isNull(notification.readAt)));
  revalidatePath("/member");
}
