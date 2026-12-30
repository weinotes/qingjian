/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  activity,
  and,
  banner,
  eq,
  feeOrder,
  feeRefund,
  inArray,
  media,
  member,
  memberAttachment,
  memberWork,
  paperSubmission,
  payment,
  post,
  type Capability,
} from "@qingjian/core";

import { getDb } from "@/lib/db";
import { canViewPrivateMedia } from "@/lib/media-access";
import { getRolesForUser, getSessionUser } from "@/lib/session";
import { isValidStorageKey, readUpload } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path: segments } = await context.params;
  const storageKey = segments.join("/");
  if (!isValidStorageKey(storageKey)) {
    return new Response("Not Found", { status: 404 });
  }

  const db = getDb();
  const rows = await db
    .select({ id: media.id, mimeType: media.mimeType })
    .from(media)
    .where(eq(media.storageKey, storageKey));
  const row = rows[0];
  if (!row) return new Response("Not Found", { status: 404 });

  const publicReference = await Promise.all([
    db
      .select({ id: post.id })
      .from(post)
      .where(
        and(
          eq(post.coverMediaId, row.id),
          eq(post.status, "published"),
          eq(post.visibility, "public"),
        ),
      )
      .limit(1),
    db
      .select({ id: activity.id })
      .from(activity)
      .where(
        and(
          eq(activity.coverMediaId, row.id),
          inArray(activity.status, ["published", "registration_closed", "finished"]),
        ),
      )
      .limit(1),
    db
      .select({ id: banner.id })
      .from(banner)
      .where(and(eq(banner.imageMediaId, row.id), eq(banner.isActive, true)))
      .limit(1),
    db
      .select({ id: memberWork.id })
      .from(memberWork)
      .where(and(eq(memberWork.coverMediaId, row.id), eq(memberWork.status, "published")))
      .limit(1),
  ]);
  const isPublic = publicReference.some((references) => references.length > 0);

  if (!isPublic) {
    const [attachments, papers, paymentProofs, refundProofs, memberOnlyPosts, workCovers, bannerRefs] =
      await Promise.all([
      db
        .select({ userId: memberAttachment.userId })
        .from(memberAttachment)
        .where(eq(memberAttachment.mediaId, row.id)),
      db
        .select({ userId: paperSubmission.userId })
        .from(paperSubmission)
        .where(eq(paperSubmission.attachmentMediaId, row.id)),
      db
        .select({ userId: feeOrder.userId })
        .from(payment)
        .innerJoin(feeOrder, eq(payment.orderId, feeOrder.id))
        .where(eq(payment.proofMediaId, row.id)),
      db
        .select({ userId: feeOrder.userId })
        .from(feeRefund)
        .innerJoin(feeOrder, eq(feeRefund.orderId, feeOrder.id))
        .where(eq(feeRefund.proofMediaId, row.id)),
      db
        .select({ id: post.id })
        .from(post)
        .where(
          and(
            eq(post.coverMediaId, row.id),
            eq(post.status, "published"),
            eq(post.visibility, "member_only"),
          ),
        )
        .limit(1),
      db
        .select({ userId: memberWork.userId })
        .from(memberWork)
        .where(eq(memberWork.coverMediaId, row.id)),
      db
        .select({ id: banner.id })
        .from(banner)
        .where(eq(banner.imageMediaId, row.id))
        .limit(1),
    ]);

    const ownerIds = [
      ...attachments.map((item) => item.userId),
      ...papers.map((item) => item.userId),
      ...paymentProofs.map((item) => item.userId),
      ...workCovers.map((item) => item.userId),
    ];
    const allowedCapabilities: Capability[] = [];
    if (attachments.length > 0) {
      allowedCapabilities.push("members.review", "members.edit", "members.export");
    }
    if (papers.length > 0 || memberOnlyPosts.length > 0) {
      allowedCapabilities.push("content.manage");
    }
    if (paymentProofs.length > 0 || refundProofs.length > 0) {
      allowedCapabilities.push("orders.view", "payments.confirm_offline");
    }
    if (workCovers.length > 0 || bannerRefs.length > 0) {
      allowedCapabilities.push("content.manage");
    }
    const hasPrivateReference =
      attachments.length > 0 ||
      papers.length > 0 ||
      paymentProofs.length > 0 ||
      refundProofs.length > 0 ||
      memberOnlyPosts.length > 0 ||
      workCovers.length > 0 ||
      bannerRefs.length > 0;
    if (!hasPrivateReference) {
      // Unreferenced media is still being managed in the admin media library.
      allowedCapabilities.push("media.manage");
    }

    const sessionUser = await getSessionUser();
    const roles = sessionUser ? await getRolesForUser(sessionUser.id) : [];
    let allowMember = false;
    if (sessionUser && memberOnlyPosts.length > 0) {
      const memberRows = await db
        .select({ status: member.status, validUntil: member.validUntil })
        .from(member)
        .where(eq(member.userId, sessionUser.id));
      const record = memberRows[0];
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(
        new Date(),
      );
      allowMember =
        record?.status === "active" &&
        record.validUntil !== null &&
        record.validUntil >= today;
    }
    if (
      !canViewPrivateMedia({
        userId: sessionUser?.id ?? null,
        roles,
        ownerIds,
        allowedCapabilities,
        allowMember,
      })
    ) {
      return new Response("Not Found", { status: 404 });
    }
  }

  const data = await readUpload(storageKey);
  if (!data) return new Response("Not Found", { status: 404 });

  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": row.mimeType,
      "Content-Length": String(data.byteLength),
      "Cache-Control": isPublic
        ? "public, max-age=31536000, immutable"
        : "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
