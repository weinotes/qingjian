"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import type { ActivityFieldType, ActivityRegistrationField } from "@qingjian/core";

import { initialActionState } from "@/lib/admin/action-state";
import { saveActivity } from "@/lib/admin/activity-actions";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const textareaClass =
  "mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm leading-relaxed outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";
const STANDARD_FIELD_KEYS = new Set(["name", "phone", "organization", "remark"]);
const FIELD_TYPE_OPTIONS: { value: ActivityFieldType; label: string }[] = [
  { value: "text", label: "单行文本" },
  { value: "textarea", label: "多行文本" },
  { value: "tel", label: "电话" },
  { value: "email", label: "邮箱" },
  { value: "number", label: "数字" },
  { value: "select", label: "下拉选择" },
];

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
  const [fields, setFields] = useState<ActivityRegistrationField[]>(
    () => activity?.fields ?? initialFields ?? [],
  );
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
    status: "draft",
    fields: initialFields ?? [],
  };

  function updateField(index: number, patch: Partial<ActivityRegistrationField>) {
    setFields((current) =>
      current.map((field, fieldIndex) => (fieldIndex === index ? { ...field, ...patch } : field)),
    );
  }

  function addField() {
    let counter = fields.length + 1;
    let key = `custom_${counter}`;
    while (fields.some((field) => field.key === key)) {
      counter++;
      key = `custom_${counter}`;
    }
    setFields((current) => [
      ...current,
      { key, label: `自定义字段 ${counter}`, type: "text", required: false },
    ]);
  }

  function removeField(index: number) {
    setFields((current) => current.filter((_, fieldIndex) => fieldIndex !== index));
  }

  return (
    <form action={formAction} className="space-y-5">
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <input type="hidden" name="formSchema" value={JSON.stringify({ fields })} />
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

      <section className="rounded-2xl border border-ink/10 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-serif-cn text-base font-bold">报名表单字段</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink/50">
              姓名、电话、单位与备注默认提供；可修改名称、必填规则和类型，也可添加自定义字段。
            </p>
          </div>
          <button
            type="button"
            onClick={addField}
            className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/75 hover:bg-ink/5"
          >
            + 添加字段
          </button>
        </div>
        <div className="mt-4 space-y-3">
          {fields.map((field, index) => {
            const isStandard = STANDARD_FIELD_KEYS.has(field.key);
            return (
              <div
                key={index}
                className="rounded-xl border border-ink/10 bg-paper/60 p-3"
              >
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
                  <label className="text-xs text-ink/55 lg:col-span-3">
                    字段标识
                    <input
                      value={field.key}
                      disabled={isStandard}
                      onChange={(event) =>
                        updateField(index, {
                          key: event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""),
                        })
                      }
                      className={`mt-1 h-9 w-full rounded-lg border border-ink/15 px-2.5 text-sm text-ink outline-none focus:border-bamboo disabled:bg-ink/5 disabled:text-ink/45 ${
                        isStandard ? "bg-ink/5" : "bg-white"
                      }`}
                    />
                  </label>
                  <label className="text-xs text-ink/55 lg:col-span-3">
                    显示名称
                    <input
                      value={field.label}
                      onChange={(event) => updateField(index, { label: event.target.value })}
                      className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-2.5 text-sm text-ink outline-none focus:border-bamboo"
                    />
                  </label>
                  <label className="text-xs text-ink/55 lg:col-span-3">
                    字段类型
                    <select
                      value={field.type}
                      onChange={(event) => {
                        const type = event.target.value as ActivityFieldType;
                        updateField(index, {
                          type,
                          ...(type === "select" ? { options: field.options ?? [] } : {}),
                        });
                      }}
                      className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-2.5 text-sm text-ink outline-none focus:border-bamboo"
                    >
                      {FIELD_TYPE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex items-end justify-between gap-2 lg:col-span-3">
                    <label className="flex h-9 items-center gap-1.5 text-xs text-ink/70">
                      <input
                        type="checkbox"
                        checked={field.required}
                        disabled={field.key === "name"}
                        onChange={(event) =>
                          updateField(index, { required: event.target.checked })
                        }
                        className="h-4 w-4 rounded border-ink/25 accent-bamboo"
                      />
                      必填
                    </label>
                    <button
                      type="button"
                      disabled={field.key === "name" || fields.length <= 1}
                      onClick={() => removeField(index)}
                      className="h-9 rounded-full border border-cinnabar/30 px-3 text-xs font-medium text-cinnabar hover:bg-cinnabar/10 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      删除
                    </button>
                  </div>
                </div>
                {field.type === "select" ? (
                  <label className="mt-3 block text-xs text-ink/55">
                    下拉选项（用英文逗号分隔）
                    <input
                      value={(field.options ?? []).join(", ")}
                      onChange={(event) =>
                        updateField(index, {
                          options: event.target.value
                            .split(",")
                            .map((item) => item.trim())
                            .filter(Boolean),
                        })
                      }
                      className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-2.5 text-sm text-ink outline-none focus:border-bamboo"
                      placeholder="例如：素食, 普通餐"
                    />
                  </label>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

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
