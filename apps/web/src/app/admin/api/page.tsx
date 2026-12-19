/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import { ApiTokenPanel } from "@/components/admin/api-token-panel";
import { getApiTokenRecord } from "@/lib/api/auth";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "开放 API · 青简管理后台" };

const endpoints: { path: string; description: string }[] = [
  { path: "GET /api/v1/meta", description: "站点公开信息（名称、英文名、标语、简介）" },
  { path: "GET /api/v1/posts?limit=20&offset=0", description: "已发布公开文章列表（不含会员专属）" },
  { path: "GET /api/v1/posts/[slug]", description: "文章详情（含 Markdown 原稿与渲染后 HTML）" },
  { path: "GET /api/v1/activities?limit=20&offset=0", description: "已发布的活动列表（含时间、地点、名额、报名费）" },
  { path: "GET /api/v1/papers?limit=20&offset=0", description: "公开的征文启事列表（征稿中 / 已截止）" },
  { path: "GET /api/v1/papers/[slug]", description: "征文详情（含 Markdown 渲染后的 HTML）" },
];

export default async function AdminApiPage() {
  await requireAdmin("settings.manage");
  const record = await getApiTokenRecord();

  return (
    <div>
      <h1 className="font-serif-cn text-2xl font-bold">开放 API</h1>
      <p className="mt-1 text-sm text-ink/60">
        为小程序、App 或第三方集成提供只读接口。所有接口需携带 <code className="rounded bg-ink/5 px-1">Authorization: Bearer &lt;令牌&gt;</code>，未携带或令牌错误返回 401。
      </p>

      <section className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-5">
        <h2 className="font-serif-cn text-lg font-bold">API 令牌</h2>
        <p className="mt-1 text-xs leading-relaxed text-ink/55">
          令牌以 SHA-256 哈希存储在设置表中，明文只在生成时显示一次。重新生成会使旧令牌立即失效。
        </p>
        <ApiTokenPanel
          prefix={record?.prefix ?? null}
          createdAt={record?.createdAt ?? null}
          revoked={record?.revoked === true}
        />
      </section>

      <section className="mt-4 rounded-2xl border border-ink/10 bg-white/60 p-5">
        <h2 className="font-serif-cn text-lg font-bold">只读接口</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {endpoints.map((item) => (
            <li key={item.path} className="flex flex-col gap-1 rounded-xl bg-paper/70 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
              <code className="text-xs font-medium text-ink">{item.path}</code>
              <span className="text-xs text-ink/60">{item.description}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-ink/50">
          示例：<code className="rounded bg-ink/5 px-1 break-all">curl -H &quot;Authorization: Bearer &lt;令牌&gt;&quot; {process.env.PUBLIC_BASE_URL ?? "http://localhost:3000"}/api/v1/posts</code>
        </p>
      </section>
    </div>
  );
}
