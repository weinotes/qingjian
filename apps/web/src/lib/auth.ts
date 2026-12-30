/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { genericOAuth, twoFactor, username } from "better-auth/plugins";

import { parseServerEnv } from "@qingjian/config";
import { authSchema, sendEmailIfConfigured } from "@qingjian/core";

import { getDb } from "./db";
import { loadEnabledOauthCredentials } from "./oauth/config";
import { buildQQOAuthConfig, type OauthCredentials } from "./oauth/providers";

const globalForAuth = globalThis as unknown as {
  __qingjianAuth?: ReturnType<typeof createAuth>;
  __qingjianOauthAuth?: { key: string; auth: ReturnType<typeof createAuth> };
};

function buildOauthKey(oauth: { wechat?: OauthCredentials; qq?: OauthCredentials }): string {
  return [
    oauth.wechat ? `${oauth.wechat.appId}:${oauth.wechat.appSecret}` : "-",
    oauth.qq ? `${oauth.qq.appId}:${oauth.qq.appSecret}` : "-",
  ].join("|");
}

function createAuth(oauth: { wechat?: OauthCredentials; qq?: OauthCredentials } = {}) {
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
      resetPasswordTokenExpiresIn: 60 * 60,
      async sendResetPassword({ user, url }) {
        const sent = await sendEmailIfConfigured({
          to: user.email,
          subject: "青简 · 重置密码",
          text: [
            `${user.name}，您好：`,
            "请打开以下链接重置您的密码，链接 1 小时内有效：",
            url,
            "如果这不是您本人的操作，请忽略此邮件，您的密码不会被修改。",
          ].join("\n\n"),
        });
        if (!sent) {
          console.warn("Password reset email skipped: SMTP is not configured");
        }
      },
    },
    ...(oauth.wechat
      ? {
          socialProviders: {
            wechat: {
              clientId: oauth.wechat.appId,
              clientSecret: oauth.wechat.appSecret,
              lang: "cn",
            },
          },
        }
      : {}),
    plugins: [
      username({
        displayUsername: false,
        minUsernameLength: 3,
        maxUsernameLength: 30,
      }),
      twoFactor({
        issuer: "青简 Qingjian",
      }),
      ...(oauth.qq ? [genericOAuth({ config: [buildQQOAuthConfig(oauth.qq)] })] : []),
    ],
    rateLimit: {
      enabled: true,
      window: 60,
      max: 120,
      customRules: {
        "/sign-in/email": { window: 60, max: 10 },
        "/sign-in/username": { window: 60, max: 10 },
        "/sign-up/email": { window: 600, max: 10 },
        "/two-factor/verify-totp": { window: 60, max: 10 },
        "/two-factor/verify-backup-code": { window: 60, max: 10 },
      },
    },
  });
}

/** Auth instance for session, password and 2FA flows (no admin-configured OAuth providers). */
export function getAuth() {
  if (!globalForAuth.__qingjianAuth) {
    globalForAuth.__qingjianAuth = createAuth();
  }
  return globalForAuth.__qingjianAuth;
}

/**
 * Auth instance for the /api/auth handler with OAuth providers loaded from the
 * admin-configured (encrypted) settings. Cached by credential fingerprint.
 */
export async function getAuthWithOAuth() {
  let oauth: { wechat?: OauthCredentials; qq?: OauthCredentials } = {};
  try {
    oauth = await loadEnabledOauthCredentials();
  } catch (error) {
    console.error("Load OAuth provider settings failed", error);
  }
  const key = buildOauthKey(oauth);
  const cached = globalForAuth.__qingjianOauthAuth;
  if (cached && cached.key === key) return cached.auth;
  const auth = createAuth(oauth);
  globalForAuth.__qingjianOauthAuth = { key, auth };
  return auth;
}
