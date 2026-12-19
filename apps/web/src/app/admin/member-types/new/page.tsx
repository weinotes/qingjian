/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import { MemberTypeForm } from "@/components/admin/member-type-form";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "新建会员类型 · 青简管理后台" };

export default async function NewMemberTypePage() {
  await requireAdmin("members.edit");
  return (
    <div className="max-w-2xl">
      <h1 className="font-serif-cn text-2xl font-bold">新建会员类型</h1>
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <MemberTypeForm />
      </div>
    </div>
  );
}
