/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { isElectionVotingOpen, isEligibleVoter, validateBallotSelection } from "./election";

describe("election rules", () => {
  it("checks the voting window", () => {
    const now = new Date("2026-12-20T10:00:00+08:00");
    expect(isElectionVotingOpen({ status: "voting", now })).toBe(true);
    expect(isElectionVotingOpen({ status: "draft", now })).toBe(false);
    expect(isElectionVotingOpen({ status: "closed", now })).toBe(false);
    expect(
      isElectionVotingOpen({ status: "voting", opensAt: new Date("2026-12-21T00:00:00+08:00"), now }),
    ).toBe(false);
    expect(
      isElectionVotingOpen({ status: "voting", closesAt: new Date("2026-12-19T00:00:00+08:00"), now }),
    ).toBe(false);
  });

  it("validates ballot selections", () => {
    expect(validateBallotSelection([], 2)).toContain("至少");
    expect(validateBallotSelection(["a", "b", "c"], 2)).toContain("最多");
    expect(validateBallotSelection(["a", "a"], 1)).toBeNull();
    expect(validateBallotSelection([" a ", "b"], 2)).toBeNull();
  });

  it("only allows active unexpired members to vote", () => {
    expect(isEligibleVoter({ status: "active", validUntil: "2027-01-01" }, "2026-12-20")).toBe(true);
    expect(isEligibleVoter({ status: "active", validUntil: "2026-01-01" }, "2026-12-20")).toBe(false);
    expect(isEligibleVoter({ status: "active", validUntil: null }, "2026-12-20")).toBe(false);
    expect(isEligibleVoter({ status: "expired", validUntil: "2027-01-01" }, "2026-12-20")).toBe(false);
    expect(isEligibleVoter(undefined, "2026-12-20")).toBe(false);
  });
});
