/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import {
  activity,
  activityRegistration,
  auditLog,
  category,
  count,
  feeOrder,
  media,
  member,
  membershipApplication,
  page,
  payment,
  post,
} from "@qingjian/core";

import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "数据备份 · 青简管理后台" };

export default async function AdminBackupPage() {
  await requireAdmin("settings.manage");
  const db = getDb();
  const counts = await Promise.all([
    db.select({ value: count() }).from(member),
    db.select({ value: count() }).from(membershipApplication),
    db.select({ value: count() }).from(feeOrder),
    db.select({ value: count() }).from(payment),
    db.select({ value: count() }).from(post),
    db.select({ value: count() }).from(page),
    db.select({ value: count() }).from(category),
    db.select({ value: count() }).from(activity),
    db.select({ value: count() }).from(activityRegistration),
    db.select({ value: count() }).from(media),
    db.select({ value: count() }).from(auditLog),
  ]);
  const labels = [
    "会员档案",
    "入会申请",
    "会费订单",
    "支付流水",
    "文章公告",
    "单页",
    "栏目",
    "活动",
    "活动报名",
    "媒体",
    "操作日志",
  ];
  const rows = labels.map((label, index) => ({
    label,
    value: counts[index]?.[0]?.value ?? 0,
  }));

  return (
    <div>
      <h1 className="font-serif-cn text-2xl font-bold">数据备份</h1>
      <p className="mt-1 text-sm text-ink/60">
        导出业务数据为 JSON 文件，便于离线留存或迁移核对。导出不包含登录凭证与会话。
      </p>

      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif-cn text-lg font-bold">全量业务数据（JSON）</h2>
            <p className="mt-1 text-xs text-ink/55">
              包含站点设置、栏目与内容、媒体元数据、会员档案与附件、分支机构和入会申请、会费订单、支付与对账记录、退费与开票、活动与报名、征文与评审、选举与选票、捐赠、通知模板、Webhook、账号基础信息、角色与最近 5000 条操作日志。
            </p>
          </div>
          <a
            href="/admin/backup/export"
            className="inline-flex h-10 shrink-0 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
          >
            下载 JSON 备份
          </a>
        </div>
        <ul className="mt-5 grid gap-2 text-xs text-ink/65 sm:grid-cols-3 lg:grid-cols-4">
          {rows.map((row) => (
            <li key={row.label} className="rounded-xl bg-paper/70 px-3 py-2">
              {row.label}：<span className="font-semibold text-ink">{row.value}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4 rounded-2xl border border-ink/10 bg-white/60 p-6 text-xs leading-relaxed text-ink/65">
        <h2 className="font-serif-cn text-base font-bold text-ink">完整容灾仍需服务器侧备份</h2>
        <p className="mt-2">
          JSON 导出不含上传的图片等文件（media 只保存元数据）。生产环境请使用{" "}
          <code className="rounded bg-ink/5 px-1 py-0.5">deploy/scripts/backup.sh</code>{" "}
          同时备份 PostgreSQL 数据库和 uploads 目录，并定期执行{" "}
          <code className="rounded bg-ink/5 px-1 py-0.5">restore.sh</code> 做恢复演练。
        </p>
      </div>
    </div>
  );
}
