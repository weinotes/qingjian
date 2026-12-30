/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  and,
  callForPapers,
  eq,
  media,
  paperSubmission,
  renderMarkdown,
} from "@qingjian/core";

import { PaperSubmitForm } from "@/components/papers/paper-submit-form";
import { PortalFooter, PortalHeader } from "@/components/portal-chrome";
import { JsonLd } from "@/components/seo/json-ld";
import { getDb } from "@/lib/db";
import { breadcrumbJsonLd, webPageJsonLd } from "@/lib/seo/json-ld";
import { absoluteUrl, buildPageMetadata, siteBaseUrl } from "@/lib/seo/metadata";
import { getSessionUser } from "@/lib/session";
import { getSiteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

const statusLabels: Record<string, string> = {
  open: "征稿中",
  closed: "已截止",
};

const submissionStatusLabels: Record<string, string> = {
  submitted: "已提交，等待评审",
  revision: "需修改后重新提交",
  accepted: "已录用",
  rejected: "未录用",
};

function formatDateTime(value: Date | null): string {
  if (!value) return "";
  return value.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [rows, site] = await Promise.all([
    getDb().select().from(callForPapers).where(eq(callForPapers.slug, slug)),
    getSiteConfig(),
  ]);
  const call = rows[0];
  if (!call || call.status === "draft") return { title: `征文投稿 · ${site.name}` };
  return buildPageMetadata({
    site,
    title: `${call.title} · 征文投稿 · ${site.name}`,
    description: call.summary ?? `${site.name}征文：${call.title}`,
    path: `/papers/${call.slug}`,
  });
}

export default async function PaperCallDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ submitted?: string }>;
}) {
  const { slug } = await params;
  const { submitted } = await searchParams;
  const db = getDb();
  const [rows, site] = await Promise.all([
    db.select().from(callForPapers).where(eq(callForPapers.slug, slug)),
    getSiteConfig(),
  ]);
  const call = rows[0];
  if (!call || call.status === "draft") notFound();
  const base = siteBaseUrl();
  const callUrl = absoluteUrl(`/papers/${call.slug}`, base);
  const jsonLd = [
    webPageJsonLd({
      name: call.title,
      description: call.summary,
      url: callUrl,
      siteName: site.name,
      siteUrl: base,
    }),
    breadcrumbJsonLd([
      { name: "首页", url: `${base}/` },
      { name: "征文投稿", url: `${base}/papers` },
      { name: call.title, url: callUrl },
    ]),
  ];

  const user = await getSessionUser();
  let submission: typeof paperSubmission.$inferSelect | undefined;
  let attachmentUrl: string | null = null;
  if (user) {
    const subRows = await db
      .select()
      .from(paperSubmission)
      .where(and(eq(paperSubmission.callId, call.id), eq(paperSubmission.userId, user.id)));
    submission = subRows[0];
    if (submission?.attachmentMediaId) {
      const mediaRows = await db
        .select({ storageKey: media.storageKey })
        .from(media)
        .where(eq(media.id, submission.attachmentMediaId));
      attachmentUrl = mediaRows[0] ? `/uploads/${mediaRows[0].storageKey}` : null;
    }
  }

  const now = new Date();
  const open =
    call.status === "open" &&
    (!call.opensAt || now >= call.opensAt) &&
    (!call.closesAt || now <= call.closesAt);
  const canSubmitHere =
    open && (!submission || submission.status === "revision");

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <PortalHeader />
      <JsonLd data={jsonLd} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-10 sm:px-8">
        <p className="text-sm">
          <Link className="text-bamboo hover:underline" href="/papers">
            ← 返回征文列表
          </Link>
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              open ? "bg-bamboo/15 text-bamboo" : "bg-ink/10 text-ink/55"
            }`}
          >
            {statusLabels[call.status] ?? call.status}
          </span>
          {call.opensAt ? <span className="text-xs text-ink/50">开始 {formatDateTime(call.opensAt)}</span> : null}
          {call.closesAt ? <span className="text-xs text-ink/50">截止 {formatDateTime(call.closesAt)}</span> : null}
        </div>
        <h1 className="mt-2 font-serif-cn text-3xl font-bold">{call.title}</h1>
        {call.summary ? <p className="mt-2 text-sm text-ink/60">{call.summary}</p> : null}
        <article
          className="rich-text mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6"
          dangerouslySetInnerHTML={{ __html: renderMarkdown(call.content) }}
        />

        <section className="mt-8 rounded-2xl border border-ink/10 bg-white/60 p-6">
          <h2 className="font-serif-cn text-lg font-bold">在线投稿</h2>
          {submitted === "1" ? (
            <p className="mt-3 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">
              稿件已提交，等待秘书处评审，结果会通过站内通知反馈。
            </p>
          ) : null}

          {submission ? (
            <div className="mt-4 rounded-xl bg-paper/70 px-4 py-3 text-sm text-ink/75">
              <p>
                我的投稿：<span className="font-semibold">{submission.title}</span> ·{" "}
                {submissionStatusLabels[submission.status] ?? submission.status}
              </p>
              {submission.reviewNote ? (
                <p className="mt-1 text-xs text-ink/65">评审意见：{submission.reviewNote}</p>
              ) : null}
              {attachmentUrl ? (
                <p className="mt-1 text-xs">
                  <a className="text-bamboo underline" href={attachmentUrl} target="_blank" rel="noreferrer">
                    查看已上传附件
                  </a>
                </p>
              ) : null}
            </div>
          ) : null}

          {canSubmitHere ? (
            <div className="mt-4">
              {user ? (
                <PaperSubmitForm
                  callId={call.id}
                  initialTitle={submission?.title}
                  initialContent={submission?.content}
                  resubmission={submission?.status === "revision"}
                />
              ) : (
                <div className="text-sm text-ink/70">
                  <p>请先登录后投稿。</p>
                  <Link
                    href="/login"
                    className="mt-3 inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
                  >
                    登录后投稿
                  </Link>
                  <p className="mt-2 text-xs text-ink/50">
                    还没有账号？
                    <Link className="ml-1 text-bamboo hover:underline" href="/register">
                      注册会员账号
                    </Link>
                  </p>
                </div>
              )}
            </div>
          ) : (
            <p className="mt-3 text-sm text-ink/65">
              {open ? "您已提交过稿件，请等待评审结果。" : "本次征文已截止，不再接收新稿件。"}
            </p>
          )}
        </section>
      </main>
      <PortalFooter />
    </div>
  );
}
