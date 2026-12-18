import { randomUUID } from "node:crypto";

import { PgBoss } from "pg-boss";

import { parseServerEnv } from "@qingjian/config";
import {
  addDays,
  and,
  createDb,
  eq,
  feeOrder,
  gte,
  isNotNull,
  lt,
  lte,
  member,
  notification,
  sendEmailIfConfigured,
  setting,
  user,
} from "@qingjian/core";

interface QueueDefinition {
  name: string;
  cron?: string;
  description: string;
}

const QUEUES: readonly QueueDefinition[] = [
  {
    name: "orders.expire",
    cron: "*/15 * * * *",
    description: "Close pending fee orders whose expires_at has passed",
  },
  {
    name: "membership.expire",
    cron: "0 1 * * *",
    description: "Mark active memberships past valid_until as expired",
  },
  {
    name: "notifications.renewal",
    cron: "0 2 * * *",
    description: "Send renewal reminders 30 / 7 / 1 days before expiry",
  },
  {
    name: "payments.reconcile",
    cron: "30 3 * * *",
    description: "Actively query payment channels and reconcile daily statements",
  },
  {
    name: "notifications.send",
    description: "Deliver notifications through channel adapters (event driven)",
  },
  {
    name: "exports.generate",
    description: "Generate member rosters and registration exports (on demand)",
  },
];

function todayShanghai(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
}

async function main() {
  const env = parseServerEnv();
  const { db, close } = createDb(env.DATABASE_URL, { max: 3 });

  const boss = new PgBoss({
    connectionString: env.DATABASE_URL,
    schema: "pgboss",
  });

  boss.on("error", (error) => {
    console.error(JSON.stringify({ event: "pgboss_error", message: String(error) }));
  });

  await boss.start();

  for (const queue of QUEUES) {
    await boss.createQueue(queue.name);
    if (queue.cron) {
      await boss.schedule(queue.name, queue.cron);
    }
  }

  const handlers: Record<string, () => Promise<Record<string, unknown>>> = {
    "orders.expire": async () => {
      const now = new Date();
      const rows = await db
        .update(feeOrder)
        .set({ status: "closed", updatedAt: now })
        .where(
          and(
            eq(feeOrder.status, "pending"),
            isNotNull(feeOrder.expiresAt),
            lt(feeOrder.expiresAt, now),
          ),
        )
        .returning({ id: feeOrder.id });
      return { closedOrders: rows.length };
    },
    "membership.expire": async () => {
      const today = todayShanghai();
      const now = new Date();
      const rows = await db
        .update(member)
        .set({ status: "expired", updatedAt: now })
        .where(
          and(
            eq(member.status, "active"),
            isNotNull(member.validUntil),
            lt(member.validUntil, today),
          ),
        )
        .returning({ id: member.id });
      return { expiredMembers: rows.length };
    },
    "notifications.renewal": async () => {
      const today = todayShanghai();
      const horizon = addDays(today, 30);
      const profileRows = await db
        .select({ value: setting.value })
        .from(setting)
        .where(eq(setting.key, "org.profile"));
      const profile = profileRows[0]?.value as { name?: string } | undefined;
      const orgName = profile?.name?.trim() || "青简";
      const base = (process.env.PUBLIC_BASE_URL ?? "").replace(/\/+$/, "");

      const rows = await db
        .select({
          id: member.id,
          userId: member.userId,
          name: member.name,
          email: member.email,
          validUntil: member.validUntil,
          userEmail: user.email,
        })
        .from(member)
        .innerJoin(user, eq(member.userId, user.id))
        .where(
          and(
            eq(member.status, "active"),
            isNotNull(member.validUntil),
            gte(member.validUntil, today),
            lte(member.validUntil, horizon),
          ),
        );

      let sent = 0;
      let skipped = 0;
      for (const row of rows) {
        const validUntil = row.validUntil;
        if (!validUntil) continue;
        const daysLeft = Math.round(
          (Date.parse(`${validUntil}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000,
        );
        if (daysLeft < 0 || daysLeft > 30) continue;

        const bucket = daysLeft <= 1 ? 1 : daysLeft <= 7 ? 7 : 30;
        const dedupeKey = `renewal:${row.id}:${validUntil}:${bucket}`;
        const title = `会费续费提醒：会员有效期将于 ${validUntil} 到期`;
        const body = `${row.name}，您的会员有效期将于 ${validUntil} 到期（剩余 ${Math.max(daysLeft, 0)} 天）。请及时登录会员中心续费，以免影响会员权益。`;

        const inserted = await db
          .insert(notification)
          .values({
            id: randomUUID(),
            userId: row.userId,
            type: "renewal.reminder",
            title,
            body,
            link: "/member/orders",
            dedupeKey,
          })
          .onConflictDoNothing()
          .returning({ id: notification.id });
        if (inserted.length === 0) {
          skipped++;
          continue;
        }
        sent++;

        const to = row.email || row.userEmail;
        if (to) {
          try {
            await sendEmailIfConfigured({
              to,
              subject: `${orgName} · 会费续费提醒`,
              text: [title, body, `查看详情：${base}/member/orders`].join("\n\n"),
            });
          } catch (error) {
            console.error(
              JSON.stringify({
                event: "renewal_email_failed",
                memberId: row.id,
                message: String(error),
              }),
            );
          }
        }
      }

      return { examined: rows.length, sent, skipped };
    },
  };

  for (const queue of QUEUES) {
    await boss.work(queue.name, async (jobs) => {
      for (const job of jobs) {
        const handler = handlers[queue.name];
        if (handler) {
          const result = await handler();
          console.log(
            JSON.stringify({ event: "job_done", queue: queue.name, jobId: job.id, result }),
          );
        } else {
          console.log(
            JSON.stringify({
              event: "job_stub",
              queue: queue.name,
              jobId: job.id,
              at: new Date().toISOString(),
            }),
          );
        }
      }
    });
  }

  const runOnce = (process.env.WORKER_RUN_ONCE ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  for (const queueName of runOnce) {
    await boss.send(queueName, {});
  }

  console.log(
    JSON.stringify({
      event: "worker_started",
      queues: QUEUES.map((q) => q.name),
      runOnce,
    }),
  );

  const shutdown = async (signal: string) => {
    console.log(JSON.stringify({ event: "worker_stopping", signal }));
    await boss.stop({ graceful: true, timeout: 5000 });
    await close();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
