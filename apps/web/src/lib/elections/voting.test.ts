/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  election,
  electionCandidate,
  electionVote,
  eq,
  member,
  memberType,
  user,
} from "@qingjian/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const envFile = fileURLToPath(new URL("../../../../../.env", import.meta.url));
if (!process.env.DATABASE_URL && existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const { closeDb, getDb } = await import("@/lib/db");
const { castBallot } = await import("./voting");

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("castBallot", () => {
  const suffix = randomUUID().slice(0, 8);
  const ids = {
    user: randomUUID(),
    memberType: randomUUID(),
    member: randomUUID(),
    election: randomUUID(),
    candidateA: randomUUID(),
    candidateB: randomUUID(),
  };

  beforeAll(async () => {
    const db = getDb();
    await db.insert(user).values({
      id: ids.user,
      name: "投票测试会员",
      email: `vote-member-${suffix}@example.test`,
    });
    await db.insert(memberType).values({
      id: ids.memberType,
      name: "投票测试类型",
      code: `vote-type-${suffix}`,
      feeAmount: 0,
      durationMonths: 12,
    });
    await db.insert(member).values({
      id: ids.member,
      userId: ids.user,
      memberNo: `QJ-V-${suffix}`,
      memberTypeId: ids.memberType,
      name: "投票测试会员",
      status: "active",
      validUntil: "2099-12-31",
    });
    await db.insert(election).values({
      id: ids.election,
      slug: `vote-test-${suffix}`,
      title: "投票并发测试",
      status: "voting",
      maxChoices: 1,
    });
    await db.insert(electionCandidate).values([
      { id: ids.candidateA, electionId: ids.election, name: "候选人甲" },
      { id: ids.candidateB, electionId: ids.election, name: "候选人乙" },
    ]);
  });

  afterAll(async () => {
    try {
      const db = getDb();
      await db.delete(election).where(eq(election.id, ids.election));
      await db.delete(member).where(eq(member.id, ids.member));
      await db.delete(memberType).where(eq(memberType.id, ids.memberType));
      await db.delete(user).where(eq(user.id, ids.user));
    } finally {
      await closeDb();
    }
  });

  it("serializes concurrent resubmissions and keeps one valid ballot", async () => {
    const results = await Promise.all([
      castBallot({
        electionId: ids.election,
        userId: ids.user,
        candidateIds: [ids.candidateA],
      }),
      castBallot({
        electionId: ids.election,
        userId: ids.user,
        candidateIds: [ids.candidateB],
      }),
    ]);
    expect(results.map((result) => result.status)).toEqual(["voted", "voted"]);

    const votes = await getDb()
      .select()
      .from(electionVote)
      .where(eq(electionVote.electionId, ids.election));
    expect(votes).toHaveLength(1);
  });
});
