/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { resolveEmailConfig } from "./email";

describe("resolveEmailConfig", () => {
  it("returns null when SMTP_HOST is not configured", () => {
    expect(resolveEmailConfig({})).toBeNull();
    expect(resolveEmailConfig({ SMTP_HOST: "   " })).toBeNull();
  });

  it("derives secure mode from port and parses credentials", () => {
    expect(
      resolveEmailConfig({
        SMTP_HOST: "smtp.example.org",
        SMTP_PORT: "465",
        SMTP_USER: "noreply@example.org",
        SMTP_PASSWORD: "secret",
        SMTP_FROM: "示例学会 <noreply@example.org>",
      }),
    ).toEqual({
      host: "smtp.example.org",
      port: 465,
      secure: true,
      user: "noreply@example.org",
      password: "secret",
      from: "示例学会 <noreply@example.org>",
    });
  });

  it("honours explicit SMTP_SECURE and falls back for invalid ports", () => {
    const config = resolveEmailConfig({
      SMTP_HOST: "smtp.example.org",
      SMTP_PORT: "abc",
      SMTP_SECURE: "false",
    });
    expect(config).toMatchObject({ port: 465, secure: false, user: undefined });
  });
});
