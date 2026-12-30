/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { buildQQOAuthConfig } from "./providers";

function jsonResponse(data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

describe("QQ OAuth provider", () => {
  it("exchanges the code and maps the QQ profile with a synthetic email", async () => {
    const requested: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL) => {
      const url = String(input);
      requested.push(url);
      if (url.includes("/oauth2.0/token")) {
        return jsonResponse({ access_token: "qq-token", expires_in: 7776000, refresh_token: "ref" });
      }
      if (url.includes("/oauth2.0/me")) {
        return jsonResponse({ client_id: "app-id", openid: "OPENID123" });
      }
      if (url.includes("/user/get_user_info")) {
        return jsonResponse({
          ret: 0,
          nickname: "测试用户",
          figureurl_qq_1: "https://example.org/avatar.png",
        });
      }
      throw new Error(`Unexpected request ${url}`);
    }) as typeof fetch;

    const config = buildQQOAuthConfig({ appId: "app-id", appSecret: "app-secret" }, fetchImpl);
    expect(config.providerId).toBe("qq");
    expect(config.pkce).toBe(false);

    const tokens = await config.getToken!({
      code: "auth-code",
      redirectURI: "https://example.org/api/auth/callback/qq",
    });
    expect(tokens.accessToken).toBe("qq-token");
    expect(tokens.refreshToken).toBe("ref");
    expect(tokens.accessTokenExpiresAt).toBeInstanceOf(Date);

    const profile = await config.getUserInfo!(tokens);
    expect(profile).toEqual({
      id: "OPENID123",
      name: "测试用户",
      email: "openid123@qq-oauth.invalid",
      image: "https://example.org/avatar.png",
      emailVerified: false,
    });
    expect(requested.some((url) => url.includes("oauth_consumer_key=app-id"))).toBe(true);
  });

  it("surface provider errors when the code exchange fails", async () => {
    const fetchImpl = (async () =>
      jsonResponse({ error: "100019", error_description: "code to access token error" })) as typeof fetch;
    const config = buildQQOAuthConfig({ appId: "app-id", appSecret: "app-secret" }, fetchImpl);
    await expect(
      config.getToken!({
        code: "bad-code",
        redirectURI: "https://example.org/api/auth/callback/qq",
      }),
    ).rejects.toThrow("code to access token error");
  });
});
