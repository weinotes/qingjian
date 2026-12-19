/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import { ElectionForm } from "@/components/admin/election-form";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "新建选举 · 青简管理后台" };

export default async function NewElectionPage() {
  await requireAdmin("members.review");
  return (
    <div className="max-w-2xl">
      <h1 className="font-serif-cn text-2xl font-bold">新建选举</h1>
      <p className="mt-1 text-sm text-ink/60">
        创建后先在「候选人 / 结果」页添加候选人，再把状态改为「投票中」并设置起止时间。
      </p>
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <ElectionForm />
      </div>
    </div>
  );
}
