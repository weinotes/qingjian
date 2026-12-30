/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  activityRegistration,
  auditLog,
  feeOrder,
  feeRefund,
  ilike,
  inArray,
  invoiceRecord,
  member,
  memberAttachment,
  memberType,
  notification,
  payment,
  post,
  user,
  userRole,
} from "@qingjian/core";

import { getDb } from "../src/lib/db";

const envFile = fileURLToPath(new URL("../../../.env", import.meta.url));
if (!process.env.DATABASE_URL && existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

async function main() {
  const db = getDb();
  const testUsers = await db
    .select({ id: user.id })
    .from(user)
    .where(ilike(user.email, "e2e-%@example.test"));
  const userIds = testUsers.map((row) => row.id);

  if (userIds.length > 0) {
    const memberRows = await db
      .select({ id: member.id })
      .from(member)
      .where(inArray(member.userId, userIds));
    const memberIds = memberRows.map((row) => row.id);

    const allOrders = await db
      .select({ id: feeOrder.id, userId: feeOrder.userId, memberId: feeOrder.memberId })
      .from(feeOrder);
    const orderIds = allOrders
      .filter(
        (order) =>
          userIds.includes(order.userId) ||
          (order.memberId !== null && memberIds.includes(order.memberId)),
      )
      .map((order) => order.id);

    if (orderIds.length > 0) {
      await db.delete(feeRefund).where(inArray(feeRefund.orderId, orderIds));
      await db.delete(invoiceRecord).where(inArray(invoiceRecord.orderId, orderIds));
      await db.delete(payment).where(inArray(payment.orderId, orderIds));
      await db.delete(feeOrder).where(inArray(feeOrder.id, orderIds));
    }
    await db.delete(notification).where(inArray(notification.userId, userIds));
    await db.delete(activityRegistration).where(inArray(activityRegistration.userId, userIds));
    await db.delete(memberAttachment).where(inArray(memberAttachment.userId, userIds));
    await db.delete(auditLog).where(inArray(auditLog.actorId, userIds));
    await db.delete(member).where(inArray(member.userId, userIds));
    await db.delete(userRole).where(inArray(userRole.userId, userIds));
    await db.delete(user).where(inArray(user.id, userIds));
  }

  await db.delete(post).where(ilike(post.slug, "e2e-%"));
  await db.delete(memberType).where(ilike(memberType.code, "e2e%"));
  console.log(JSON.stringify({ event: "e2e_cleanup_done", users: userIds.length }));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
