/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";

import {
  and,
  election,
  electionCandidate,
  electionVote,
  eq,
  inArray,
  isElectionVotingOpen,
  isEligibleVoter,
  member,
  sql,
  validateBallotSelection,
} from "@qingjian/core";

import { getDb } from "@/lib/db";

export type CastBallotResult =
  | { status: "voted"; slug: string; choiceCount: number }
  | {
      status:
        | "not_found"
        | "closed"
        | "ineligible"
        | "invalid_selection"
        | "invalid_candidates"
        | "failed";
      error: string;
    };

function todayShanghai(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(now);
}

export async function castBallot(input: {
  electionId: string;
  userId: string;
  candidateIds: readonly string[];
  now?: Date;
}): Promise<CastBallotResult> {
  const now = input.now ?? new Date();
  const today = todayShanghai(now);
  const candidateIds = [
    ...new Set(
      input.candidateIds
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  ];

  try {
    return await getDb().transaction(async (tx) => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext(${`election:${input.electionId}:${input.userId}`})::bigint)`,
      );

      const electionRows = await tx
        .select()
        .from(election)
        .where(eq(election.id, input.electionId));
      const round = electionRows[0];
      if (!round) return { status: "not_found" as const, error: "选举不存在" };
      if (!isElectionVotingOpen({ ...round, now })) {
        return { status: "closed" as const, error: "当前不在投票时间内" };
      }

      const memberRows = await tx
        .select({ status: member.status, validUntil: member.validUntil })
        .from(member)
        .where(eq(member.userId, input.userId));
      if (!isEligibleVoter(memberRows[0], today)) {
        return {
          status: "ineligible" as const,
          error: "只有有效会员可以参与投票，请先完成入会或续费。",
        };
      }

      const selectionError = validateBallotSelection(candidateIds, round.maxChoices);
      if (selectionError) {
        return { status: "invalid_selection" as const, error: selectionError };
      }

      const validCandidates = await tx
        .select({ id: electionCandidate.id })
        .from(electionCandidate)
        .where(
          and(
            eq(electionCandidate.electionId, round.id),
            inArray(electionCandidate.id, candidateIds),
          ),
        );
      if (validCandidates.length !== candidateIds.length) {
        return {
          status: "invalid_candidates" as const,
          error: "所选候选人无效，请刷新页面后重试。",
        };
      }

      await tx
        .delete(electionVote)
        .where(
          and(eq(electionVote.electionId, round.id), eq(electionVote.userId, input.userId)),
        );
      await tx.insert(electionVote).values(
        candidateIds.map((candidateId) => ({
          id: randomUUID(),
          electionId: round.id,
          userId: input.userId,
          candidateId,
          createdAt: now,
        })),
      );
      return { status: "voted" as const, slug: round.slug, choiceCount: candidateIds.length };
    });
  } catch (error) {
    console.error("Cast election ballot failed", input.electionId, input.userId, error);
    return { status: "failed", error: "提交选票失败，请稍后重试。" };
  }
}
