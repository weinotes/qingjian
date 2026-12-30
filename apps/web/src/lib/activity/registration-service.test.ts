/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { activity, activityRegistration, eq, user } from "@qingjian/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const envFile = fileURLToPath(new URL("../../../../../.env", import.meta.url));
if (!process.env.DATABASE_URL && existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const { closeDb, getDb } = await import("@/lib/db");
const { registerActivityForUser } = await import("./registration-service");

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("registerActivityForUser paid activities", () => {
  const suffix = randomUUID().slice(0, 8);
  const activityId = randomUUID();
  const paidUser = { id: randomUUID(), email: `paid-${suffix}@example.test` };
  const secondUser = { id: randomUUID(), email: `wait-${suffix}@example.test` };

  beforeAll(async () => {
    const db = getDb();
    await db.insert(user).values([
      { id: paidUser.id, name: "待缴费报名人", email: paidUser.email },
      { id: secondUser.id, name: "候补报名人", email: secondUser.email },
    ]);
    await db.insert(activity).values({
      id: activityId,
      slug: `paid-activity-${suffix}`,
      title: "收费测试活动",
      status: "published",
      capacity: 1,
      waitlistEnabled: true,
      feeAmount: 10000,
    });
  });

  afterAll(async () => {
    const db = getDb();
    await db.delete(activityRegistration).where(eq(activityRegistration.activityId, activityId));
    await db.delete(activity).where(eq(activity.id, activityId));
    await db.delete(user).where(eq(user.id, paidUser.id));
    await db.delete(user).where(eq(user.id, secondUser.id));
    await closeDb();
  });

  it("holds the seat in pending_payment until payment and waitlists overflow", async () => {
    const first = await registerActivityForUser({
      activityId,
      targetUserId: paidUser.id,
      formValues: { name: "待缴费报名人" },
      mode: "public",
    });
    expect(first.ok).toBe(true);
    if (first.ok) expect(first.status).toBe("pending_payment");

    const second = await registerActivityForUser({
      activityId,
      targetUserId: secondUser.id,
      formValues: { name: "候补报名人" },
      mode: "public",
    });
    expect(second.ok).toBe(true);
    if (second.ok) expect(second.status).toBe("waitlisted");
  });
});
