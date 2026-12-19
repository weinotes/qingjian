/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import { DEFAULT_ACTIVITY_REGISTRATION_FIELDS } from "@qingjian/core";

import { ActivityForm } from "@/components/admin/activity-form";
import { getMediaOptions } from "@/lib/media-options";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "新建活动 · 青简管理后台" };

export default async function NewActivityPage() {
  await requireAdmin("activities.manage");
  const media = await getMediaOptions();
  return (
    <div className="max-w-3xl">
      <h1 className="font-serif-cn text-2xl font-bold">新建活动</h1>
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <ActivityForm
          media={media}
          initialFields={DEFAULT_ACTIVITY_REGISTRATION_FIELDS.map((field) => ({ ...field }))}
        />
      </div>
    </div>
  );
}
