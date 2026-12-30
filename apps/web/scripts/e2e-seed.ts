/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { hashPassword } from "better-auth/crypto";

import {
  account,
  and,
  DEFAULT_MEMBERSHIP_APPLICATION_FIELDS,
  eq,
  memberType,
  or,
  user,
  userRole,
} from "@qingjian/core";
import { getAuth } from "../src/lib/auth";
import { getDb } from "../src/lib/db";

const envFile = fileURLToPath(new URL("../../../.env", import.meta.url));
if (!process.env.DATABASE_URL && existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

export const E2E_ADMIN_EMAIL = "e2e-admin@example.test";
export const E2E_ADMIN_PASSWORD = "e2etestpass";

async function ensureAdmin(): Promise<string> {
  const db = getDb();
  const existing = await db
    .select({ id: user.id })
    .from(user)
    .where(or(eq(user.email, E2E_ADMIN_EMAIL), eq(user.username, "e2e_admin")))
    .limit(1);
  let userId = existing[0]?.id;

  if (!userId) {
    const result = await getAuth().api.signUpEmail({
      body: { email: E2E_ADMIN_EMAIL, password: E2E_ADMIN_PASSWORD, name: "E2E 管理员" },
    });
    userId = result.user.id;
  } else {
    const now = new Date();
    await db.update(user).set({ email: E2E_ADMIN_EMAIL, name: "E2E 管理员", updatedAt: now }).where(eq(user.id, userId));
    const passwordHash = await hashPassword(E2E_ADMIN_PASSWORD);
    const credentialRows = await db
      .select({ id: account.id })
      .from(account)
      .where(and(eq(account.userId, userId), eq(account.providerId, "credential")))
      .limit(1);
    if (credentialRows[0]) {
      await db
        .update(account)
        .set({ password: passwordHash, updatedAt: now })
        .where(eq(account.id, credentialRows[0].id));
    } else {
      await db.insert(account).values({
        id: randomUUID(),
        accountId: userId,
        providerId: "credential",
        userId,
        password: passwordHash,
      });
    }
  }

  await db
    .insert(userRole)
    .values({ id: randomUUID(), userId, role: "super_admin", createdBy: userId })
    .onConflictDoNothing();
  return userId;
}

async function main() {
  await ensureAdmin();
  const db = getDb();
  const suffix = Date.now();
  await db.insert(memberType).values({
    id: randomUUID(),
    name: "E2E 测试会员",
    code: `e2e_member_${suffix}`,
    feeAmount: 2000,
    durationMonths: 12,
    requiresApproval: true,
    isActive: true,
    sortOrder: 0,
    formSchema: { fields: [...DEFAULT_MEMBERSHIP_APPLICATION_FIELDS] },
  });
  console.log(`[e2e-seed] admin ready: ${E2E_ADMIN_EMAIL}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
