/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { activity, eq, getActivityRegistrationFields } from "@qingjian/core";

import { ActivityForm } from "@/components/admin/activity-form";
import { toDateTimeLocalValue } from "@/lib/datetime";
import { getDb } from "@/lib/db";
import { getMediaOptions } from "@/lib/media-options";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "编辑活动 · 青简管理后台" };

export default async function EditActivityPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("activities.manage");
  const { id } = await params;
  const [rows, media] = await Promise.all([
    getDb().select().from(activity).where(eq(activity.id, id)),
    getMediaOptions(),
  ]);
  const existing = rows[0];
  if (!existing) notFound();

  return (
    <div className="max-w-3xl">
      <h1 className="font-serif-cn text-2xl font-bold">编辑活动</h1>
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <ActivityForm
          media={media}
          activity={{
            id: existing.id,
            title: existing.title,
            slug: existing.slug,
            coverMediaId: existing.coverMediaId ?? "",
            summary: existing.summary ?? "",
            content: existing.content,
            mode: existing.mode,
            location: existing.location ?? "",
            startAt: toDateTimeLocalValue(existing.startAt),
            endAt: toDateTimeLocalValue(existing.endAt),
            registrationStartAt: toDateTimeLocalValue(existing.registrationStartAt),
            registrationEndAt: toDateTimeLocalValue(existing.registrationEndAt),
            capacity: existing.capacity ? String(existing.capacity) : "",
            feeYuan: existing.feeAmount > 0 ? (existing.feeAmount / 100).toFixed(2) : "",
            waitlistEnabled: existing.waitlistEnabled,
            memberOnly: existing.memberOnly,
            status: existing.status,
            fields: getActivityRegistrationFields(existing.formSchema),
          }}
        />
      </div>
    </div>
  );
}
