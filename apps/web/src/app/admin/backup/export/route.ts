/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  activity,
  activityRegistration,
  auditLog,
  branch,
  callForPapers,
  can,
  category,
  desc,
  donation,
  election,
  electionCandidate,
  electionVote,
  feeOrder,
  feeRefund,
  invoiceRecord,
  media,
  member,
  memberAttachment,
  memberType,
  membershipApplication,
  notification,
  notificationTemplate,
  page,
  paperReview,
  paperSubmission,
  payment,
  paymentReconcileRun,
  post,
  setting,
  user,
  userRole,
  webhookDelivery,
  webhookEndpoint,
} from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { getRolesForUser, getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return new Response("Unauthorized", { status: 401 });
  const roles = await getRolesForUser(sessionUser.id);
  if (!can(roles, "settings.manage")) return new Response("Forbidden", { status: 403 });

  const db = getDb();
  const [
    users,
    userRoles,
    settings,
    categories,
    pages,
    posts,
    memberTypes,
    members,
    applications,
    orders,
    payments,
    refunds,
    invoices,
    activities,
    registrations,
    notifications,
    mediaRows,
    audits,
    attachments,
    branches,
    callsForPapers,
    paperSubmissions,
    paperReviews,
    donations,
    elections,
    electionCandidates,
    electionVotes,
    notificationTemplates,
    webhookEndpoints,
    webhookDeliveries,
    paymentReconcileRuns,
  ] = await Promise.all([
    db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        image: user.image,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      })
      .from(user),
    db.select().from(userRole),
    db.select().from(setting),
    db.select().from(category),
    db.select().from(page),
    db.select().from(post),
    db.select().from(memberType),
    db.select().from(member),
    db.select().from(membershipApplication),
    db.select().from(feeOrder),
    db.select().from(payment),
    db.select().from(feeRefund),
    db.select().from(invoiceRecord),
    db.select().from(activity),
    db.select().from(activityRegistration),
    db.select().from(notification),
    db.select().from(media),
    db.select().from(auditLog).orderBy(desc(auditLog.createdAt)).limit(5000),
    db.select().from(memberAttachment),
    db.select().from(branch).orderBy(branch.sortOrder, branch.name),
    db.select().from(callForPapers),
    db.select().from(paperSubmission),
    db.select().from(paperReview),
    db.select().from(donation),
    db.select().from(election),
    db.select().from(electionCandidate),
    db.select().from(electionVote),
    db.select().from(notificationTemplate),
    db.select().from(webhookEndpoint),
    db.select().from(webhookDelivery),
    db.select().from(paymentReconcileRun),
  ]);

  const now = new Date();
  const payload = {
    app: "qingjian",
    format: 1,
    exportedAt: now.toISOString(),
    exportedBy: sessionUser.email,
    note: "登录凭证（session / account / verification）不在导出范围内；上传文件请用 deploy/scripts/backup.sh 单独备份 uploads 目录。",
    data: {
      settings,
      categories,
      pages,
      posts,
      media: mediaRows,
      memberTypes,
      members,
      membershipApplications: applications,
      feeOrders: orders,
      payments,
      feeRefunds: refunds,
      invoiceRecords: invoices,
      activities,
      activityRegistrations: registrations,
      notifications,
      memberAttachments: attachments,
      branches,
      callsForPapers,
      paperSubmissions,
      paperReviews,
      donations,
      elections,
      electionCandidates,
      electionVotes,
      notificationTemplates,
      webhookEndpoints,
      webhookDeliveries,
      paymentReconcileRuns,
      users,
      userRoles,
      auditLogs: audits,
    },
  };

  await writeAudit({
    actorId: sessionUser.id,
    action: "system.export_backup",
    targetType: "setting",
    targetId: "backup",
    diff: { members: members.length, orders: orders.length, posts: posts.length },
  });

  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(now);
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="qingjian-backup-${date}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
