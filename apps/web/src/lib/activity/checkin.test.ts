/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  checkinUrl,
  isCheckinWindowOpen,
  signCheckinToken,
  verifyCheckinToken,
} from "./checkin";

describe("activity check-in tokens", () => {
  const originalSecret = process.env.BETTER_AUTH_SECRET;

  beforeEach(() => {
    process.env.BETTER_AUTH_SECRET = "test-checkin-secret-0000000000000000000000";
  });

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.BETTER_AUTH_SECRET;
    else process.env.BETTER_AUTH_SECRET = originalSecret;
  });

  it("signs and verifies per-activity tokens", () => {
    const token = signCheckinToken("activity-a");
    expect(token).toMatch(/^\d+\.[A-Za-z0-9_-]{32}$/);
    expect(verifyCheckinToken("activity-a", token)).toBe(true);
    expect(verifyCheckinToken("activity-b", token)).toBe(false);
    expect(verifyCheckinToken("activity-a", "tampered")).toBe(false);
    expect(verifyCheckinToken("activity-a", "")).toBe(false);
  });

  it("fails closed when the signing secret is missing", () => {
    const token = signCheckinToken("activity-a");
    delete process.env.BETTER_AUTH_SECRET;
    expect(() => signCheckinToken("activity-a")).toThrow();
    expect(verifyCheckinToken("activity-a", token)).toBe(false);
  });

  it("rejects expired tokens", () => {
    const now = 1_800_000_000_000;
    const token = signCheckinToken("activity-a", now, 60);
    expect(verifyCheckinToken("activity-a", token, now + 59_000)).toBe(true);
    expect(verifyCheckinToken("activity-a", token, now + 61_000)).toBe(false);
  });

  it("builds an absolute check-in url", () => {
    const url = checkinUrl("activity-a", "https://example.org/");
    expect(url.startsWith("https://example.org/checkin?activity=activity-a&token=")).toBe(true);
    const token = new URL(url).searchParams.get("token") ?? "";
    expect(verifyCheckinToken("activity-a", token)).toBe(true);
  });
});

describe("activity check-in window", () => {
  const startAt = new Date("2026-12-20T09:00:00+08:00");
  const endAt = new Date("2026-12-20T17:00:00+08:00");

  it("allows check-in from 24 hours before start through 24 hours after end", () => {
    expect(
      isCheckinWindowOpen({
        startAt,
        endAt,
        now: new Date("2026-12-19T09:00:00+08:00"),
      }),
    ).toBe(true);
    expect(
      isCheckinWindowOpen({
        startAt,
        endAt,
        now: new Date("2026-12-21T17:00:00+08:00"),
      }),
    ).toBe(true);
  });

  it("rejects check-in outside the configured window", () => {
    expect(
      isCheckinWindowOpen({
        startAt,
        endAt,
        now: new Date("2026-12-19T08:59:59+08:00"),
      }),
    ).toBe(false);
    expect(
      isCheckinWindowOpen({
        startAt,
        endAt,
        now: new Date("2026-12-21T17:00:01+08:00"),
      }),
    ).toBe(false);
  });
});
