/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { resolveSmsConfig, sendSms, sendSmsIfConfigured } from "./sms";

describe("SMS adapter", () => {
  it("stays disabled unless provider, endpoint and token are configured", () => {
    expect(resolveSmsConfig({})).toBeNull();
    expect(resolveSmsConfig({ SMS_PROVIDER: "http" })).toBeNull();
    expect(
      resolveSmsConfig({ SMS_PROVIDER: "http", SMS_HTTP_ENDPOINT: "https://sms.example.org/send" }),
    ).toBeNull();
    expect(
      resolveSmsConfig({
        SMS_PROVIDER: "http",
        SMS_HTTP_ENDPOINT: "https://sms.example.org/send",
        SMS_HTTP_TOKEN: "secret",
        SMS_SIGN_NAME: "青简",
      }),
    ).toEqual({
      provider: "http",
      endpoint: "https://sms.example.org/send",
      token: "secret",
      signName: "青简",
    });
  });

  it("posts the message with a bearer token and reports HTTP failures", async () => {
    const captured: { url?: string; init?: RequestInit } = {};
    const fetchOk = (async (url: string, init?: RequestInit) => {
      captured.url = url;
      captured.init = init;
      return new Response("ok", { status: 200 });
    }) as unknown as typeof fetch;
    const result = await sendSms(
      { provider: "http", endpoint: "https://sms.example.org/send", token: "secret", signName: "青简" },
      { to: "13800000000", content: "验证码 1234" },
      fetchOk,
    );
    expect(result.ok).toBe(true);
    expect(captured.url).toBe("https://sms.example.org/send");
    expect(captured.init?.method).toBe("POST");
    expect((captured.init?.headers as Record<string, string> | undefined)?.authorization).toBe(
      "Bearer secret",
    );
    expect(JSON.parse(String(captured.init?.body))).toEqual({
      to: "13800000000",
      content: "验证码 1234",
      sign: "青简",
    });

    const fetchFail = (async () => new Response("bad", { status: 500 })) as unknown as typeof fetch;
    const failed = await sendSms(
      { provider: "http", endpoint: "https://sms.example.org/send", token: "secret" },
      { to: "13800000000", content: "x" },
      fetchFail,
    );
    expect(failed).toEqual({ ok: false, error: "HTTP 500" });
  });

  it("does nothing when unconfigured", async () => {
    const fetchSpy = (async () => {
      throw new Error("should not be called");
    }) as unknown as typeof fetch;
    expect(await sendSmsIfConfigured({ to: "1", content: "x" }, {}, fetchSpy)).toBe(false);
  });
});
