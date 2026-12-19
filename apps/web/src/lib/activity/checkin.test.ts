/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { checkinUrl, signCheckinToken, verifyCheckinToken } from "./checkin";

describe("activity check-in tokens", () => {
  it("signs and verifies per-activity tokens", () => {
    const token = signCheckinToken("activity-a");
    expect(token).toHaveLength(32);
    expect(verifyCheckinToken("activity-a", token)).toBe(true);
    expect(verifyCheckinToken("activity-b", token)).toBe(false);
    expect(verifyCheckinToken("activity-a", "tampered")).toBe(false);
  });

  it("builds an absolute check-in url", () => {
    const url = checkinUrl("activity-a", "https://example.org/");
    expect(url.startsWith("https://example.org/checkin?activity=activity-a&token=")).toBe(true);
    expect(new URL(url).searchParams.get("token")).toBe(signCheckinToken("activity-a"));
  });
});
