/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import Link from "next/link";
import { useActionState } from "react";

import { initialActionState } from "@/lib/admin/action-state";
import { savePage } from "@/lib/admin/content-actions";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const textareaClass =
  "mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm leading-relaxed outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

export interface PageFormValues {
  id?: string;
  title: string;
  slug: string;
  content: string;
  status: "draft" | "published";
  seoTitle: string;
  seoDescription: string;
}

export function PageForm({ page }: { page?: PageFormValues }) {
  const [state, formAction, pending] = useActionState(savePage, initialActionState);
  const values: PageFormValues = page ?? {
    title: "",
    slug: "",
    content: "",
    status: "draft",
    seoTitle: "",
    seoDescription: "",
  };

  return (
    <form action={formAction} className="space-y-5">
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="title">
            页面标题
          </label>
          <input
            id="title"
            name="title"
            required
            defaultValue={values.title}
            className={inputClass}
            placeholder="例如：学会章程"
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
            placeholder="留空自动生成，如 charter"
          />
        </div>
      </div>
      <div>
        <label className={labelClass} htmlFor="status">
          状态
        </label>
        <select id="status" name="status" defaultValue={values.status} className={inputClass}>
          <option value="draft">草稿</option>
          <option value="published">已发布</option>
        </select>
      </div>
      <div>
        <label className={labelClass} htmlFor="content">
          页面正文
        </label>
        <textarea
          id="content"
          name="content"
          rows={14}
          required
          defaultValue={values.content}
          className={textareaClass}
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="seoTitle">
            SEO 标题（可选）
          </label>
          <input id="seoTitle" name="seoTitle" defaultValue={values.seoTitle} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="seoDescription">
            SEO 描述（可选）
          </label>
          <input
            id="seoDescription"
            name="seoDescription"
            defaultValue={values.seoDescription}
            className={inputClass}
          />
        </div>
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
          href="/admin/pages"
          className="inline-flex h-11 items-center rounded-full border border-ink/15 px-5 text-sm font-medium text-ink/75 hover:bg-ink/5"
        >
          取消
        </Link>
      </div>
    </form>
  );
}
