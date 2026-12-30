/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { GenericOAuthConfig } from "better-auth/plugins";

export interface OauthCredentials {
  appId: string;
  appSecret: string;
}

const QQ_AUTHORIZE_URL = "https://graph.qq.com/oauth2.0/authorize";
const QQ_TOKEN_URL = "https://graph.qq.com/oauth2.0/token";
const QQ_ME_URL = "https://graph.qq.com/oauth2.0/me";
const QQ_USER_INFO_URL = "https://graph.qq.com/user/get_user_info";

function parseQQPayload(text: string): Record<string, unknown> | null {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    // QQ may answer with JSONP: callback( {...} );
  }
  const match = /^callback\(\s*(\{[\s\S]*\})\s*\);?$/.exec(trimmed);
  if (!match?.[1]) return null;
  try {
    return JSON.parse(match[1]) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Builds the generic OAuth provider config for QQ Connect (QQ 互联) website
 * applications. QQ has no OIDC discovery, returns no email and needs a
 * two-step profile lookup (`/oauth2.0/me` for openid, then `get_user_info`).
 */
export function buildQQOAuthConfig(
  credentials: OauthCredentials,
  fetchImpl: typeof fetch = fetch,
): GenericOAuthConfig {
  const { appId, appSecret } = credentials;
  return {
    providerId: "qq",
    name: "QQ",
    clientId: appId,
    clientSecret: appSecret,
    authorizationUrl: QQ_AUTHORIZE_URL,
    tokenUrl: QQ_TOKEN_URL,
    scopes: ["get_user_info"],
    pkce: false,
    async getToken({ code, redirectURI }) {
      const url = new URL(QQ_TOKEN_URL);
      url.searchParams.set("grant_type", "authorization_code");
      url.searchParams.set("client_id", appId);
      url.searchParams.set("client_secret", appSecret);
      url.searchParams.set("code", code);
      url.searchParams.set("redirect_uri", redirectURI);
      url.searchParams.set("fmt", "json");
      const response = await fetchImpl(url.toString(), {
        method: "GET",
        signal: AbortSignal.timeout(10000),
      });
      const text = await response.text();
      const data = parseQQPayload(text);
      if (!response.ok || !data || typeof data.access_token !== "string") {
        const message =
          typeof data?.error_description === "string"
            ? data.error_description
            : `QQ 授权码交换失败（HTTP ${response.status}）`;
        throw new Error(message);
      }
      const expiresIn = Number(data.expires_in);
      return {
        tokenType: "Bearer",
        accessToken: data.access_token,
        refreshToken: typeof data.refresh_token === "string" ? data.refresh_token : undefined,
        accessTokenExpiresAt: new Date(
          Date.now() + (Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 7776000) * 1000,
        ),
        raw: data,
      };
    },
    async getUserInfo(tokens) {
      if (!tokens.accessToken) return null;
      const meUrl = new URL(QQ_ME_URL);
      meUrl.searchParams.set("access_token", tokens.accessToken);
      meUrl.searchParams.set("fmt", "json");
      const meResponse = await fetchImpl(meUrl.toString(), {
        method: "GET",
        signal: AbortSignal.timeout(10000),
      });
      const me = parseQQPayload(await meResponse.text());
      const openid = typeof me?.openid === "string" ? me.openid : "";
      if (!meResponse.ok || !openid) return null;

      const infoUrl = new URL(QQ_USER_INFO_URL);
      infoUrl.searchParams.set("access_token", tokens.accessToken);
      infoUrl.searchParams.set("oauth_consumer_key", appId);
      infoUrl.searchParams.set("openid", openid);
      infoUrl.searchParams.set("fmt", "json");
      const infoResponse = await fetchImpl(infoUrl.toString(), {
        method: "GET",
        signal: AbortSignal.timeout(10000),
      });
      const info = parseQQPayload(await infoResponse.text());
      const nickname =
        typeof info?.nickname === "string" && info.nickname.trim().length > 0
          ? info.nickname.trim()
          : "QQ 用户";
      const image =
        typeof info?.figureurl_qq_1 === "string"
          ? info.figureurl_qq_1
          : typeof info?.figureurl_qq_2 === "string"
            ? info.figureurl_qq_2
            : undefined;
      return {
        id: openid,
        name: nickname,
        email: `${openid.toLowerCase()}@qq-oauth.invalid`,
        image,
        emailVerified: false,
      };
    },
  };
}
