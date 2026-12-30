/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import { useActionState } from "react";

import { initialActionState } from "@/lib/admin/action-state";
import { submitWorkAction } from "@/lib/works/actions";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const textareaClass =
  "mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm leading-relaxed outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

export function WorkSubmitForm() {
  const [state, formAction, pending] = useActionState(submitWorkAction, initialActionState);

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="work-title">
            作品标题 <span className="text-cinnabar">*</span>
          </label>
          <input
            id="work-title"
            name="title"
            required
            maxLength={100}
            className={inputClass}
            placeholder="例如：七律·咏梅"
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="work-type">
            作品类型 <span className="text-cinnabar">*</span>
          </label>
          <select id="work-type" name="workType" required defaultValue="poetry" className={inputClass}>
            <option value="poetry">诗词</option>
            <option value="calligraphy">书法</option>
            <option value="painting">绘画</option>
            <option value="other">其他</option>
          </select>
        </div>
      </div>
      <div>
        <label className={labelClass} htmlFor="work-content">
          作品正文 / 说明（最多 8000 字）
        </label>
        <textarea
          id="work-content"
          name="content"
          rows={6}
          maxLength={8000}
          className={textareaClass}
          placeholder="诗词正文、作品释文或创作说明；书画作品可上传图片后在此补充说明"
        />
      </div>
      <div>
        <label className={labelClass} htmlFor="work-cover">
          作品图片（可选，图片不超过 5 MB，书画作品建议上传）
        </label>
        <input
          id="work-cover"
          name="cover"
          type="file"
          accept="image/*"
          className="mt-1.5 block w-full text-sm text-ink/70 file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-ink/10 file:px-4 file:py-2 file:text-sm file:font-medium file:text-ink hover:file:bg-ink/15"
        />
      </div>
      {state.error ? (
        <p className="rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 items-center rounded-full bg-ink px-6 text-sm font-semibold text-paper transition-colors hover:bg-ink/90 disabled:opacity-60"
      >
        {pending ? "提交中…" : "提交作品（审核后公开展示）"}
      </button>
    </form>
  );
}
