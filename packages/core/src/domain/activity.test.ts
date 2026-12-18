import { describe, expect, it } from "vitest";

import { decideRegistrationStatus, isRegistrationWindowOpen } from "./activity";

describe("activity registration rules", () => {
  it("confirms until capacity is reached", () => {
    expect(decideRegistrationStatus({ confirmedCount: 0, capacity: 2, waitlistEnabled: false })).toBe(
      "confirmed",
    );
    expect(decideRegistrationStatus({ confirmedCount: 1, capacity: 2, waitlistEnabled: false })).toBe(
      "confirmed",
    );
  });

  it("waitlists or rejects when full", () => {
    expect(decideRegistrationStatus({ confirmedCount: 2, capacity: 2, waitlistEnabled: true })).toBe(
      "waitlisted",
    );
    expect(decideRegistrationStatus({ confirmedCount: 2, capacity: 2, waitlistEnabled: false })).toBe(
      "full",
    );
  });

  it("treats unlimited capacity as always confirmed", () => {
    expect(
      decideRegistrationStatus({ confirmedCount: 999, capacity: null, waitlistEnabled: false }),
    ).toBe("confirmed");
  });

  it("checks the registration window", () => {
    const now = new Date("2026-12-18T10:00:00+08:00");
    expect(isRegistrationWindowOpen({ status: "published", now })).toBe(true);
    expect(isRegistrationWindowOpen({ status: "draft", now })).toBe(false);
    expect(
      isRegistrationWindowOpen({
        status: "published",
        registrationStartAt: new Date("2026-12-20T00:00:00+08:00"),
        now,
      }),
    ).toBe(false);
    expect(
      isRegistrationWindowOpen({
        status: "published",
        registrationEndAt: new Date("2026-12-01T00:00:00+08:00"),
        now,
      }),
    ).toBe(false);
  });
});
