/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { username } from "better-auth/plugins";

import { parseServerEnv } from "@qingjian/config";
import { authSchema } from "@qingjian/core";

import { getDb } from "./db";

const globalForAuth = globalThis as unknown as {
  __qingjianAuth?: ReturnType<typeof createAuth>;
};

function createAuth() {
  const env = parseServerEnv();
  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: authSchema,
    }),
    emailAndPassword: {
      enabled: true,
    },
    plugins: [
      username({
        displayUsername: false,
        minUsernameLength: 3,
        maxUsernameLength: 30,
      }),
    ],
  });
}

export function getAuth() {
  if (!globalForAuth.__qingjianAuth) {
    globalForAuth.__qingjianAuth = createAuth();
  }
  return globalForAuth.__qingjianAuth;
}
