/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

export function isElectionVotingOpen(input: {
  status: string;
  opensAt?: Date | null;
  closesAt?: Date | null;
  now?: Date;
}): boolean {
  const now = input.now ?? new Date();
  if (input.status !== "voting") return false;
  if (input.opensAt && now < input.opensAt) return false;
  if (input.closesAt && now > input.closesAt) return false;
  return true;
}

/** Returns an error message, or null when the selection is a valid ballot. */
export function validateBallotSelection(
  candidateIds: readonly string[],
  maxChoices: number,
): string | null {
  const unique = new Set(candidateIds.map((id) => id.trim()).filter(Boolean));
  if (unique.size === 0) return "请至少选择一位候选人";
  if (unique.size > maxChoices) return `最多只能选择 ${maxChoices} 位候选人`;
  return null;
}

/** Active member with an unexpired validity date, evaluated in Asia/Shanghai. */
export function isEligibleVoter(
  member: { status: string; validUntil?: string | null } | undefined,
  today: string,
): boolean {
  if (!member) return false;
  return member.status === "active" && Boolean(member.validUntil) && (member.validUntil as string) >= today;
}
