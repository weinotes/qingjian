/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import Link from "next/link";
import { useActionState } from "react";

import { initialActionState } from "@/lib/admin/action-state";
import { saveCallForPapers } from "@/lib/papers/actions";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const textareaClass =
  "mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm leading-relaxed outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

export interface CallFormValues {
  id?: string;
  title: string;
  slug: string;
  summary: string;
  content: string;
  opensAt: string;
  closesAt: string;
  status: "draft" | "open" | "closed";
}

export function CallForm({ call }: { call?: CallFormValues }) {
  const [state, formAction, pending] = useActionState(saveCallForPapers, initialActionState);
  const values: CallFormValues = call ?? {
    title: "",
    slug: "",
    summary: "",
    content: "",
    opensAt: "",
    closesAt: "",
    status: "draft",
  };

  return (
    <form action={formAction} className="space-y-5">
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={labelClass} htmlFor="title">
            征文标题
          </label>
          <input
            id="title"
            name="title"
            required
            maxLength={200}
            defaultValue={values.title}
            className={inputClass}
            placeholder="例如：2026 年毛泽东诗词研究征文启事"
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="slug">
            Slug（链接标识）
          </label>
          <input
            id="slug"
            name="slug"
            defaultValue={values.slug}
            className={inputClass}
            placeholder="留空自动生成，如 call-2026"
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="status">
            状态
          </label>
          <select id="status" name="status" defaultValue={values.status} className={inputClass}>
            <option value="draft">草稿</option>
            <option value="open">征稿中</option>
            <option value="closed">已截止</option>
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="opensAt">
            开始时间（可不限）
          </label>
          <input
            id="opensAt"
            name="opensAt"
            type="datetime-local"
            defaultValue={values.opensAt}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="closesAt">
            截止时间（可不限）
          </label>
          <input
            id="closesAt"
            name="closesAt"
            type="datetime-local"
            defaultValue={values.closesAt}
            className={inputClass}
          />
        </div>
      </div>
      <div>
        <label className={labelClass} htmlFor="summary">
          摘要（列表页展示）
        </label>
        <textarea
          id="summary"
          name="summary"
          rows={2}
          maxLength={500}
          defaultValue={values.summary}
          className={textareaClass}
        />
      </div>
      <div>
        <label className={labelClass} htmlFor="content">
          征文启事正文（支持 Markdown）
        </label>
        <textarea
          id="content"
          name="content"
          rows={12}
          defaultValue={values.content}
          className={textareaClass}
        />
      </div>

      {state.error ? (
        <p className="rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          {state.error}
        </p>
      ) : null}

      <div className="flex items-center gap-3 pt-1">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 items-center rounded-full bg-ink px-6 text-sm font-semibold text-paper transition-colors hover:bg-ink/90 disabled:opacity-60"
        >
          {pending ? "保存中…" : "保存"}
        </button>
        <Link
          href="/admin/papers"
          className="inline-flex h-11 items-center rounded-full border border-ink/15 px-5 text-sm font-medium text-ink/75 hover:bg-ink/5"
        >
          取消
        </Link>
      </div>
    </form>
  );
}
