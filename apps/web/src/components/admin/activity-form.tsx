/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import Link from "next/link";
import { useActionState } from "react";

import type { ActivityRegistrationField } from "@qingjian/core";

import { initialActionState } from "@/lib/admin/action-state";
import { saveActivity } from "@/lib/admin/activity-actions";
import { FormFieldsEditor } from "@/components/admin/form-fields-editor";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const textareaClass =
  "mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm leading-relaxed outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

export interface ActivityFormValues {
  id?: string;
  title: string;
  slug: string;
  coverMediaId: string;
  summary: string;
  content: string;
  mode: "offline" | "online" | "hybrid";
  location: string;
  startAt: string;
  endAt: string;
  registrationStartAt: string;
  registrationEndAt: string;
  capacity: string;
  waitlistEnabled: boolean;
  memberOnly: boolean;
  feeYuan: string;
  status: "draft" | "published" | "registration_closed" | "finished" | "cancelled";
  fields: ActivityRegistrationField[];
}

export function ActivityForm({
  activity,
  initialFields,
  media = [],
}: {
  activity?: ActivityFormValues;
  initialFields?: ActivityRegistrationField[];
  media?: { id: string; filename: string }[];
}) {
  const [state, formAction, pending] = useActionState(saveActivity, initialActionState);
  const values: ActivityFormValues = activity ?? {
    title: "",
    slug: "",
    coverMediaId: "",
    summary: "",
    content: "",
    mode: "offline",
    location: "",
    startAt: "",
    endAt: "",
    registrationStartAt: "",
    registrationEndAt: "",
    capacity: "",
    waitlistEnabled: true,
    memberOnly: false,
    feeYuan: "",
    status: "draft",
    fields: initialFields ?? [],
  };

  return (
    <form action={formAction} className="space-y-5">
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={labelClass} htmlFor="title">
            活动标题
          </label>
          <input
            id="title"
            name="title"
            required
            defaultValue={values.title}
            className={inputClass}
            placeholder="例如：2026 年度学术年会"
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
          <label className={labelClass} htmlFor="status">
            状态
          </label>
          <select id="status" name="status" defaultValue={values.status} className={inputClass}>
            <option value="draft">草稿</option>
            <option value="published">已发布（开放报名）</option>
            <option value="registration_closed">报名截止</option>
            <option value="finished">已结束</option>
            <option value="cancelled">已取消</option>
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="mode">
            举办形式
          </label>
          <select id="mode" name="mode" defaultValue={values.mode} className={inputClass}>
            <option value="offline">线下</option>
            <option value="online">线上</option>
            <option value="hybrid">线上 + 线下</option>
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="location">
            地点 / 线上链接说明
          </label>
          <input
            id="location"
            name="location"
            defaultValue={values.location}
            className={inputClass}
            placeholder="例如：学会报告厅 / 腾讯会议号"
          />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="startAt">
            活动开始时间
          </label>
          <input
            id="startAt"
            name="startAt"
            type="datetime-local"
            defaultValue={values.startAt}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="endAt">
            活动结束时间
          </label>
          <input
            id="endAt"
            name="endAt"
            type="datetime-local"
            defaultValue={values.endAt}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="registrationStartAt">
            报名开始时间（可不限）
          </label>
          <input
            id="registrationStartAt"
            name="registrationStartAt"
            type="datetime-local"
            defaultValue={values.registrationStartAt}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="registrationEndAt">
            报名截止时间（可不限）
          </label>
          <input
            id="registrationEndAt"
            name="registrationEndAt"
            type="datetime-local"
            defaultValue={values.registrationEndAt}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="capacity">
            人数上限（留空不限）
          </label>
          <input
            id="capacity"
            name="capacity"
            type="number"
            min={1}
            defaultValue={values.capacity}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="feeYuan">
            报名费（元，留空或 0 表示免费）
          </label>
          <input
            id="feeYuan"
            name="feeYuan"
            inputMode="decimal"
            defaultValue={values.feeYuan}
            className={inputClass}
            placeholder="例如：50"
          />
        </div>
        <div className="flex flex-wrap items-end gap-6 pb-2">
          <label className="flex items-center gap-2 text-sm text-ink/80">
            <input
              type="checkbox"
              name="waitlistEnabled"
              defaultChecked={values.waitlistEnabled}
              className="h-4 w-4 rounded border-ink/25 accent-bamboo"
            />
            满额开启候补
          </label>
          <label className="flex items-center gap-2 text-sm text-ink/80">
            <input
              type="checkbox"
              name="memberOnly"
              defaultChecked={values.memberOnly}
              className="h-4 w-4 rounded border-ink/25 accent-bamboo"
            />
            仅限有效会员报名
          </label>
        </div>
      </div>

      <FormFieldsEditor
        title="报名表单字段"
        description="姓名、电话、单位与备注默认提供；可修改名称、必填规则和类型，也可添加自定义字段。"
        initialFields={values.fields}
        anchorKeys={["name"]}
      />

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

      <div>
        <label className={labelClass} htmlFor="summary">
          活动摘要（列表页展示）
        </label>
        <textarea
          id="summary"
          name="summary"
          rows={2}
          defaultValue={values.summary}
          className={textareaClass}
        />
      </div>
      <div>
        <label className={labelClass} htmlFor="content">
          活动详情
        </label>
        <textarea
          id="content"
          name="content"
          rows={10}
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
          href="/admin/activities"
          className="inline-flex h-11 items-center rounded-full border border-ink/15 px-5 text-sm font-medium text-ink/75 hover:bg-ink/5"
        >
          取消
        </Link>
      </div>
    </form>
  );
}
