/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import Link from "next/link";
import { useActionState } from "react";

import { initialActionState } from "@/lib/admin/action-state";
import { savePost } from "@/lib/admin/content-actions";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const textareaClass =
  "mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm leading-relaxed outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

export interface PostFormValues {
  id?: string;
  title: string;
  slug: string;
  categoryId: string;
  coverMediaId: string;
  excerpt: string;
  content: string;
  status: "draft" | "published";
  visibility: "public" | "member_only";
  isPinned: boolean;
  seoTitle: string;
  seoDescription: string;
}

export function PostForm({
  post,
  categories,
  media = [],
}: {
  post?: PostFormValues;
  categories: { id: string; name: string }[];
  media?: { id: string; filename: string }[];
}) {
  const [state, formAction, pending] = useActionState(savePost, initialActionState);
  const values: PostFormValues = post ?? {
    title: "",
    slug: "",
    categoryId: "",
    coverMediaId: "",
    excerpt: "",
    content: "",
    status: "draft",
    visibility: "public",
    isPinned: false,
    seoTitle: "",
    seoDescription: "",
  };

  return (
    <form action={formAction} className="space-y-5">
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={labelClass} htmlFor="title">
            标题
          </label>
          <input
            id="title"
            name="title"
            required
            defaultValue={values.title}
            className={inputClass}
            placeholder="例如：关于召开 2026 年学术年会的通知"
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
            placeholder="留空自动生成，如 annual-meeting-2026"
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="categoryId">
            所属栏目
          </label>
          <select
            id="categoryId"
            name="categoryId"
            defaultValue={values.categoryId}
            className={inputClass}
          >
            <option value="">未分类</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
      </div>

        <div>
          <label className={labelClass} htmlFor="coverMediaId">
            封面图（可选，来自媒体库）
          </label>
          <select
            id="coverMediaId"
            name="coverMediaId"
            defaultValue={values.coverMediaId}
            className={inputClass}
          >
            <option value="">无封面</option>
            {media.map((item) => (
              <option key={item.id} value={item.id}>
                {item.filename}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-ink/50">
            没有合适的图片？前往 <Link className="text-bamboo hover:underline" href="/admin/media">媒体库</Link> 上传。
          </p>
        </div>

      <div className="grid gap-5 sm:grid-cols-3">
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
          <label className={labelClass} htmlFor="visibility">
            可见性
          </label>
          <select
            id="visibility"
            name="visibility"
            defaultValue={values.visibility}
            className={inputClass}
          >
            <option value="public">公开</option>
            <option value="member_only">仅会员（仅有效会员可读）</option>
          </select>
        </div>
        <div className="flex items-end pb-2">
          <label className="flex items-center gap-2 text-sm text-ink/80">
            <input
              type="checkbox"
              name="isPinned"
              defaultChecked={values.isPinned}
              className="h-4 w-4 rounded border-ink/25 accent-bamboo"
            />
            置顶显示
          </label>
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="excerpt">
          摘要（列表页显示）
        </label>
        <textarea
          id="excerpt"
          name="excerpt"
          rows={2}
          defaultValue={values.excerpt}
          className={textareaClass}
          placeholder="一两句话概括内容"
        />
      </div>

      <div>
        <label className={labelClass} htmlFor="content">
          正文（支持 Markdown：标题、加粗、列表、链接、引用、代码块；普通换行会保留）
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
          <input
            id="seoTitle"
            name="seoTitle"
            defaultValue={values.seoTitle}
            className={inputClass}
          />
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
          href="/admin/posts"
          className="inline-flex h-11 items-center rounded-full border border-ink/15 px-5 text-sm font-medium text-ink/75 hover:bg-ink/5"
        >
          取消
        </Link>
      </div>
    </form>
  );
}
