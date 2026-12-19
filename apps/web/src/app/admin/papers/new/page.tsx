/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import { CallForm } from "@/components/admin/call-form";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "新建征文 · 青简管理后台" };

export default async function NewPaperCallPage() {
  await requireAdmin("content.manage");
  return (
    <div className="max-w-2xl">
      <h1 className="font-serif-cn text-2xl font-bold">新建征文</h1>
      <p className="mt-1 text-sm text-ink/60">状态设为「征稿中」且在征稿期内，会员才可提交稿件。</p>
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <CallForm />
      </div>
    </div>
  );
}
