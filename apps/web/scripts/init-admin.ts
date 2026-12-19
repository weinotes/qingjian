/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";

import { eq, user, userRole } from "@qingjian/core";

import { getAuth } from "../src/lib/auth";
import { getDb } from "../src/lib/db";

async function main() {
  const rawArgs = process.argv.slice(2);
  const args = rawArgs[0] === "--" ? rawArgs.slice(1) : rawArgs;
  const [email, password, name = "系统管理员"] = args;

  if (!email || !password) {
    console.error("Usage: pnpm --filter @qingjian/web init-admin -- <email> <password> [name]");
    process.exit(1);
  }
  if (password.length < 8) {
    console.error("Password must be at least 8 characters.");
    process.exit(1);
  }

  const db = getDb();
  const existing = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  let userId = existing[0]?.id;

  if (!userId) {
    const auth = getAuth();
    const result = await auth.api.signUpEmail({
      body: { email, password, name },
    });
    userId = result.user.id;
    console.log(`Created account: ${email}`);
  } else {
    console.log(`Account already exists: ${email}`);
  }

  await db
    .insert(userRole)
    .values({
      id: randomUUID(),
      userId,
      role: "super_admin",
      createdBy: userId,
    })
    .onConflictDoNothing();

  console.log(`Granted super_admin to ${email} (user id: ${userId})`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
