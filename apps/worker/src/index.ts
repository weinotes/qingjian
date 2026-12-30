/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { PgBoss } from "pg-boss";

import { parseServerEnv } from "@qingjian/config";
import {
  activity,
  activityRegistration,
  addDays,
  and,
  asc,
  applyNotificationTemplate,
  auditLog,
  buildOrderNo,
  createDb,
  decideReconcileAction,
  deliverWebhookEvent,
  eq,
  feeOrder,
  gt,
  gte,
  inArray,
  isNotNull,
  isPatchUpgrade,
  isUpdatePolicy,
  lt,
  lte,
  member,
  notification,
  notificationTemplate,
  or,
  payment,
  paymentReconcileRun,
  queryAlipayTrade,
  queryWechatOrder,
  resolveAlipayConfig,
  resolveAlipayStored,
  resolveWechatPayConfig,
  resolveWechatPayStored,
  sendEmailIfConfigured,
  sendSmsIfConfigured,
  selectActivitiesStartingOn,
  setting,
  sql,
  updateJob,
  user,
  type ReconcileChannelState,
  type SQL,
} from "@qingjian/core";

interface QueueDefinition {
  name: string;
  cron?: string;
  description: string;
}

const QUEUES = [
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
    description: "Query online payment channels and recover/close/flag pending orders",
  },
  {
    name: "activities.remind",
    cron: "0 8 * * *",
    description: "Remind confirmed attendees one day before activity start",
  },
  {
    name: "activities.finish",
    cron: "*/30 * * * *",
    description: "Mark published activities past end_at as finished",
  },
  {
    name: "updates.check",
    cron: "15 * * * *",
    description: "Enqueue patch update requests when the configured policy allows",
  },
] as const satisfies readonly QueueDefinition[];

type QueueName = (typeof QUEUES)[number]["name"];

function todayShanghai(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
}

async function loadPendingOnlinePayments(
  db: ReturnType<typeof createDb>["db"],
  since: Date,
  cursor: { createdAt: Date; id: string } | null,
  limit: number,
) {
  const cursorCondition: SQL | undefined = cursor
    ? or(
        gt(payment.createdAt, cursor.createdAt),
        and(eq(payment.createdAt, cursor.createdAt), gt(payment.id, cursor.id)),
      )
    : undefined;
  return db
    .select({
      payment,
      orderNo: feeOrder.orderNo,
      orderAmount: feeOrder.amount,
      orderStatus: feeOrder.status,
      orderUserId: feeOrder.userId,
      orderMemberId: feeOrder.memberId,
      periodStart: feeOrder.periodStart,
      periodEnd: feeOrder.periodEnd,
    })
    .from(payment)
    .innerJoin(feeOrder, eq(payment.orderId, feeOrder.id))
    .where(
      and(
        eq(payment.status, "created"),
        inArray(payment.channel, ["wechat", "alipay"]),
        gte(payment.createdAt, since),
        cursorCondition,
      ),
    )
    .orderBy(asc(payment.createdAt), asc(payment.id))
    .limit(limit);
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

  const handlers: Record<QueueName, () => Promise<Record<string, unknown>>> = {
    "orders.expire": async () => {
      const now = new Date();
      const expiryRows = await db.select().from(setting).where(eq(setting.key, "order.expiry"));
      const rawEventDays = Number(
        (expiryRows[0]?.value as { eventDays?: unknown } | undefined)?.eventDays,
      );
      const eventDays =
        Number.isFinite(rawEventDays) && rawEventDays >= 1 && rawEventDays <= 90
          ? Math.trunc(rawEventDays)
          : 3;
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
        .returning({
          id: feeOrder.id,
          purpose: feeOrder.purpose,
          activityId: feeOrder.activityId,
          userId: feeOrder.userId,
        });

      let registrationsCancelled = 0;
      let waitlistedPromoted = 0;
      for (const order of rows) {
        if (order.purpose !== "event" || !order.activityId) continue;
        const activityId = order.activityId;
        try {
          const outcome = await db.transaction(async (tx) => {
            await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${activityId})::bigint)`);
            const actRows = await tx
              .select({
                id: activity.id,
                title: activity.title,
                feeAmount: activity.feeAmount,
              })
              .from(activity)
              .where(eq(activity.id, activityId));
            const act = actRows[0];
            if (!act) return { cancelled: false, promoted: false };

            const regRows = await tx
              .select({ id: activityRegistration.id, status: activityRegistration.status })
              .from(activityRegistration)
              .where(
                and(
                  eq(activityRegistration.activityId, activityId),
                  eq(activityRegistration.userId, order.userId),
                ),
              );
            const reg = regRows[0];
            if (!reg || reg.status !== "pending_payment") {
              return { cancelled: false, promoted: false };
            }

            const now = new Date();
            await tx
              .update(activityRegistration)
              .set({ status: "cancelled", updatedAt: now })
              .where(eq(activityRegistration.id, reg.id));

            const waitlist = await tx
              .select({ id: activityRegistration.id, userId: activityRegistration.userId })
              .from(activityRegistration)
              .where(
                and(
                  eq(activityRegistration.activityId, activityId),
                  eq(activityRegistration.status, "waitlisted"),
                ),
              )
              .orderBy(asc(activityRegistration.createdAt), asc(activityRegistration.id))
              .limit(1);
            const next = waitlist[0];
            if (!next) return { cancelled: true, promoted: false };

            await tx
              .update(activityRegistration)
              .set({
                status: act.feeAmount > 0 ? "pending_payment" : "confirmed",
                updatedAt: now,
              })
              .where(eq(activityRegistration.id, next.id));

            if (act.feeAmount > 0) {
              const existingOrder = await tx
                .select({ id: feeOrder.id })
                .from(feeOrder)
                .where(
                  and(
                    eq(feeOrder.userId, next.userId),
                    eq(feeOrder.activityId, activityId),
                    eq(feeOrder.purpose, "event"),
                    eq(feeOrder.status, "pending"),
                  ),
                );
              if (!existingOrder[0]) {
                const today = todayShanghai();
                const orderId = randomUUID();
                await tx.insert(feeOrder).values({
                  id: orderId,
                  orderNo: buildOrderNo(today, randomUUID().replace(/-/g, "")),
                  userId: next.userId,
                  memberId: null,
                  activityId,
                  memberTypeId: null,
                  purpose: "event",
                  amount: act.feeAmount,
                  currency: "CNY",
                  status: "pending",
                  expiresAt: new Date(Date.now() + eventDays * 24 * 60 * 60 * 1000),
                  remark: `活动报名：${act.title}`,
                });
              }
            }

            await tx.insert(notification).values({
              id: randomUUID(),
              userId: next.userId,
              type: "activity.registration",
              title: "活动候补已转为正式报名",
              body:
                act.feeAmount > 0
                  ? `「${act.title}」已有名额空出，您已从候补名单转为正式报名，需缴纳报名费 ¥${(act.feeAmount / 100).toFixed(2)}，请前往会员中心完成缴费，缴费确认后名额方为保留。`
                  : `「${act.title}」已有名额空出，您已从候补名单转为正式报名。`,
              link: act.feeAmount > 0 ? "/member/orders" : null,
            });
            return { cancelled: true, promoted: true };
          });
          if (outcome.cancelled) registrationsCancelled++;
          if (outcome.promoted) waitlistedPromoted++;
        } catch (error) {
          console.error(
            JSON.stringify({
              event: "expired_order_registration_release_failed",
              orderId: order.id,
              message: String(error),
            }),
          );
        }
      }

      return { closedOrders: rows.length, registrationsCancelled, waitlistedPromoted };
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
      const templateRows = await db
        .select()
        .from(notificationTemplate)
        .where(eq(notificationTemplate.type, "renewal.reminder"));
      const template = templateRows[0] ?? null;

      const rows = await db
        .select({
          id: member.id,
          userId: user.id,
          name: member.name,
          email: member.email,
          phone: member.phone,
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
      let smsSent = 0;
      for (const row of rows) {
        const validUntil = row.validUntil;
        if (!validUntil) continue;
        const daysLeft = Math.round(
          (Date.parse(`${validUntil}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000,
        );
        if (daysLeft < 0 || daysLeft > 30) continue;

        const bucket = daysLeft <= 1 ? 1 : daysLeft <= 7 ? 7 : 30;
        const dedupeKey = `renewal:${row.id}:${validUntil}:${bucket}`;
        const applied = applyNotificationTemplate(template, {
          title: `会费续费提醒：会员有效期将于 ${validUntil} 到期`,
          body: `${row.name}，您的会员有效期将于 ${validUntil} 到期（剩余 ${Math.max(daysLeft, 0)} 天）。请及时登录会员中心续费，以免影响会员权益。`,
        });
        const title = applied.title;
        const body = applied.body;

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

        if (row.phone) {
          try {
            if (
              await sendSmsIfConfigured({
                to: row.phone,
                content: `【${orgName}】${title}`,
              })
            ) {
              smsSent++;
            }
          } catch (error) {
            console.error(
              JSON.stringify({
                event: "renewal_sms_failed",
                memberId: row.id,
                message: String(error),
              }),
            );
          }
        }
      }

      return { examined: rows.length, sent, skipped, smsSent };
    },
    "payments.reconcile": async () => {
      const startedAt = new Date();
      const runId = randomUUID();
      const summary = {
        checked: 0,
        recovered: 0,
        closed: 0,
        mismatches: [] as { orderNo?: string; channel: string; reason: string }[],
      };
      let errorNote: string | null = null;
      try {
        const secret = process.env.BETTER_AUTH_SECRET ?? "";
        const wechatSetting = (
          await db.select().from(setting).where(eq(setting.key, "payment.wechat"))
        )[0];
        const alipaySetting = (
          await db.select().from(setting).where(eq(setting.key, "payment.alipay"))
        )[0];
        const wechatConfig = wechatSetting
          ? resolveWechatPayStored(wechatSetting.value, secret)
          : resolveWechatPayConfig(process.env);
        const alipayConfig = alipaySetting
          ? resolveAlipayStored(alipaySetting.value, secret)
          : resolveAlipayConfig(process.env);
        if (!wechatConfig && !alipayConfig) {
          errorNote = "未配置微信支付或支付宝，跳过对账";
        } else {
          const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
          const MAX_RECONCILE_ROWS = 1000;
          const BATCH_SIZE = 100;
          let cursor: { createdAt: Date; id: string } | null = null;
          let processed = 0;
          while (processed < MAX_RECONCILE_ROWS) {
            const rows = await loadPendingOnlinePayments(db, since, cursor, BATCH_SIZE);
            if (rows.length === 0) break;

          for (const row of rows) {
            const channel = row.payment.channel === "alipay" ? "alipay" : "wechat";
            if (channel === "wechat" && !wechatConfig) continue;
            if (channel === "alipay" && !alipayConfig) continue;
            summary.checked++;

            let channelState: ReconcileChannelState = "UNKNOWN";
            let channelAmountFen: number | undefined;
            let channelTradeNo: string | undefined;
            if (channel === "wechat") {
              const queryResult = await queryWechatOrder(wechatConfig!, row.orderNo);
              if (!queryResult.ok) {
                summary.mismatches.push({
                  orderNo: row.orderNo,
                  channel,
                  reason: queryResult.error ?? "query_failed",
                });
                continue;
              }
              channelState = queryResult.state ?? "UNKNOWN";
              channelAmountFen = queryResult.amountFen;
              channelTradeNo = queryResult.transactionId;
            } else {
              const queryResult = await queryAlipayTrade(alipayConfig!, row.orderNo);
              if (!queryResult.ok) {
                summary.mismatches.push({
                  orderNo: row.orderNo,
                  channel,
                  reason: queryResult.error ?? "query_failed",
                });
                continue;
              }
              channelState = queryResult.state ?? "UNKNOWN";
              channelAmountFen = queryResult.amountFen;
              channelTradeNo = queryResult.tradeNo;
            }

            const action = decideReconcileAction({
              localStatus: row.orderStatus === "paid" ? "paid" : "pending",
              channelState,
              channelAmountFen,
              orderAmountFen: row.orderAmount,
            });
            const now = new Date();
            if (action === "recover") {
              try {
                const recovered = await db.transaction(async (tx) => {
                  const claimedOrder = await tx
                    .update(feeOrder)
                    .set({ status: "paid", paidAt: now, updatedAt: now })
                    .where(
                      and(
                        eq(feeOrder.id, row.payment.orderId),
                        eq(feeOrder.status, "pending"),
                      ),
                    )
                    .returning({ id: feeOrder.id });
                  if (claimedOrder.length === 0) return false;

                  const claimedPayment = await tx
                    .update(payment)
                    .set({
                      status: "paid",
                      paidAt: now,
                      amount: row.orderAmount,
                      ...(channelTradeNo ? { channelTradeNo } : {}),
                      rawPayload: {
                        reconciled: true,
                        channelState,
                        amountFen: channelAmountFen ?? null,
                      },
                      updatedAt: now,
                    })
                    .where(
                      and(eq(payment.id, row.payment.id), eq(payment.status, "created")),
                    )
                    .returning({ id: payment.id });
                  if (claimedPayment.length === 0) {
                    throw new Error("Local payment was concurrently changed");
                  }
                  if (row.orderMemberId) {
                    await tx
                      .update(member)
                      .set({
                        status: "active",
                        validFrom: row.periodStart,
                        validUntil: row.periodEnd,
                        updatedAt: now,
                      })
                      .where(eq(member.id, row.orderMemberId));
                  }
                  await tx.insert(auditLog).values({
                    id: randomUUID(),
                    actorId: null,
                    action: "fee_order.online_paid",
                    targetType: "fee_order",
                    targetId: row.payment.orderId,
                    diff: { orderNo: row.orderNo, channel, autoReconciled: true },
                  });
                  await tx.insert(notification).values({
                    id: randomUUID(),
                    userId: row.orderUserId,
                    type: "order.paid",
                    title: "会费订单支付成功",
                    body: `订单 ${row.orderNo} 已通过对账确认到账，订单状态已更新。`,
                    link: "/member",
                  });
                  return true;
                });
                if (recovered) {
                  summary.recovered++;
                  await deliverWebhookEvent(
                    db,
                    "order.paid",
                    {
                      orderNo: row.orderNo,
                      amount: row.orderAmount,
                      channel,
                      userId: row.orderUserId,
                      reconciled: true,
                    },
                    { secretKey: secret },
                  );
                }
              } catch (error) {
                summary.mismatches.push({
                  orderNo: row.orderNo,
                  channel,
                  reason: "recover_failed: " + String(error).slice(0, 120),
                });
              }
            } else if (action === "close") {
              await db
                .update(payment)
                .set({ status: "closed", updatedAt: now })
                .where(eq(payment.id, row.payment.id));
              summary.closed++;
            } else if (action === "mismatch") {
              summary.mismatches.push({
                orderNo: row.orderNo,
                channel,
                reason: `amount mismatch: channel=${channelAmountFen ?? "?"} local=${row.orderAmount}`,
              });
            }
          }

            processed += rows.length;
            const last = rows[rows.length - 1];
            if (!last || rows.length < BATCH_SIZE) break;
            cursor = { createdAt: last.payment.createdAt, id: last.payment.id };
          }
        }
      } catch (error) {
        errorNote = error instanceof Error ? error.message : "reconcile failed";
        console.error(JSON.stringify({ event: "reconcile_failed", message: String(error) }));
      }

      try {
        await db.insert(paymentReconcileRun).values({
          id: runId,
          startedAt,
          finishedAt: new Date(),
          checked: summary.checked,
          recovered: summary.recovered,
          closed: summary.closed,
          mismatches: summary.mismatches,
          error: errorNote,
        });
      } catch (error) {
        console.error(JSON.stringify({ event: "reconcile_run_log_failed", message: String(error) }));
      }

      return {
        checked: summary.checked,
        recovered: summary.recovered,
        closed: summary.closed,
        mismatches: summary.mismatches.length,
        error: errorNote,
      };
    },
    "activities.remind": async () => {
      const tomorrow = addDays(todayShanghai(), 1);
      const profileRows = await db
        .select({ value: setting.value })
        .from(setting)
        .where(eq(setting.key, "org.profile"));
      const orgName =
        ((profileRows[0]?.value as { name?: string } | undefined)?.name ?? "").trim() || "青简";
      const templateRows = await db
        .select()
        .from(notificationTemplate)
        .where(eq(notificationTemplate.type, "activity.registration"));
      const template = templateRows[0] ?? null;

      const acts = await db
        .select({
          id: activity.id,
          title: activity.title,
          slug: activity.slug,
          startAt: activity.startAt,
          location: activity.location,
        })
        .from(activity)
        .where(and(eq(activity.status, "published"), isNotNull(activity.startAt)));
      const tomorrowActs = selectActivitiesStartingOn(acts, tomorrow);

      let sent = 0;
      let skipped = 0;
      for (const act of tomorrowActs) {
        const regs = await db
          .select({
            regId: activityRegistration.id,
            userId: activityRegistration.userId,
            email: user.email,
          })
          .from(activityRegistration)
          .innerJoin(user, eq(activityRegistration.userId, user.id))
          .where(
            and(
              eq(activityRegistration.activityId, act.id),
              inArray(activityRegistration.status, ["confirmed", "attended"]),
            ),
          );
        for (const reg of regs) {
          const dedupeKey = `activity-remind:${reg.regId}:${tomorrow}`;
          const applied = applyNotificationTemplate(template, {
            title: `活动提醒：${act.title} 将于 ${tomorrow} 举行`,
            body: `您报名的活动「${act.title}」将于 ${tomorrow} 举行${act.location ? `，地点：${act.location}` : ""}。请提前安排好时间，准时参加。`,
          });
          const inserted = await db
            .insert(notification)
            .values({
              id: randomUUID(),
              userId: reg.userId,
              type: "activity.registration",
              title: applied.title,
              body: applied.body,
              link: `/activities/${act.slug}`,
              dedupeKey,
            })
            .onConflictDoNothing()
            .returning({ id: notification.id });
          if (inserted.length === 0) {
            skipped++;
            continue;
          }
          sent++;
          if (reg.email) {
            try {
              await sendEmailIfConfigured({
                to: reg.email,
                subject: `${orgName} · ${applied.title}`,
                text: [applied.title, applied.body].join("\n\n"),
              });
            } catch (error) {
              console.error(
                JSON.stringify({ event: "activity_remind_email_failed", regId: reg.regId, message: String(error) }),
              );
            }
          }
        }
      }

      return { activities: tomorrowActs.length, sent, skipped };
    },
    "activities.finish": async () => {
      const now = new Date();
      const rows = await db
        .update(activity)
        .set({ status: "finished", updatedAt: now })
        .where(
          and(
            inArray(activity.status, ["published", "registration_closed"]),
            isNotNull(activity.endAt),
            lt(activity.endAt, now),
          ),
        )
        .returning({ id: activity.id });
      return { finishedActivities: rows.length };
    },
    "updates.check": async () => {
      try {
        if ((process.env.UPDATE_CHECK_DISABLED ?? "").trim().toLowerCase() === "true") {
          return { skipped: "disabled" };
        }
        const policyRows = await db
          .select({ value: setting.value })
          .from(setting)
          .where(eq(setting.key, "update.policy"));
        const policyValue = (policyRows[0]?.value as { policy?: string } | undefined)?.policy;
        const policy = isUpdatePolicy(policyValue) ? policyValue : "manual";
        if (policy !== "patch") return { policy, skipped: true };

        let currentVersion = process.env.APP_VERSION?.trim() ?? "";
        if (!currentVersion) {
          try {
            const packagePath = fileURLToPath(new URL("../../web/package.json", import.meta.url));
            const pkg = JSON.parse(readFileSync(packagePath, "utf8")) as { version?: string };
            currentVersion = pkg.version?.trim() ?? "";
          } catch {
            currentVersion = "";
          }
        }
        if (!currentVersion) return { policy, skipped: "version_unknown" };

        const feedUrl =
          process.env.UPDATE_CHECK_URL?.trim() ||
          "https://api.github.com/repos/weinotes/qingjian/releases/latest";
        const response = await fetch(feedUrl, {
          headers: {
            accept: "application/vnd.github+json",
            "user-agent": `qingjian-worker/${currentVersion}`,
          },
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) return { policy, skipped: `http_${response.status}` };
        const payload = (await response.json()) as { tag_name?: unknown; draft?: unknown };
        if (payload.draft === true || typeof payload.tag_name !== "string") {
          return { policy, skipped: "invalid_release" };
        }
        const latestVersion = payload.tag_name.replace(/^v/i, "");
        if (!isPatchUpgrade(latestVersion, currentVersion)) {
          return { policy, currentVersion, latestVersion, skipped: "not_patch" };
        }

        const outcome = await db.transaction(async (tx) => {
          await tx.execute(
            sql`select pg_advisory_xact_lock(hashtext('update_job:request')::bigint)`,
          );
          const active = await tx
            .select({ id: updateJob.id })
            .from(updateJob)
            .where(inArray(updateJob.status, ["pending", "running"]));
          if (active[0]) return { action: "already_active", jobId: active[0].id };
          const jobId = randomUUID();
          await tx.insert(updateJob).values({
            id: jobId,
            requestedBy: null,
            targetVersion: latestVersion,
            status: "pending",
          });
          return { action: "requested", jobId };
        });
        return { policy, currentVersion, latestVersion, ...outcome };
      } catch (error) {
        console.error(
          JSON.stringify({ event: "updates_check_failed", message: String(error) }),
        );
        return { error: error instanceof Error ? error.message : "updates check failed" };
      }
    },
  };

  for (const queue of QUEUES) {
    await boss.work(queue.name, async (jobs) => {
      for (const job of jobs) {
        const handler = handlers[queue.name];
        const result = await handler();
        console.log(
          JSON.stringify({ event: "job_done", queue: queue.name, jobId: job.id, result }),
        );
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
