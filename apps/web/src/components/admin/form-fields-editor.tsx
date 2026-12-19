/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import { useState } from "react";

import type { FormField, FormFieldType } from "@qingjian/core";

const FIELD_TYPE_OPTIONS: { value: FormFieldType; label: string }[] = [
  { value: "text", label: "单行文本" },
  { value: "textarea", label: "多行文本" },
  { value: "tel", label: "电话" },
  { value: "email", label: "邮箱" },
  { value: "number", label: "数字" },
  { value: "select", label: "下拉选择" },
];

export interface FormFieldsEditorProps {
  /** Hidden input name holding the serialized `{ fields }` schema. */
  name?: string;
  title: string;
  description: string;
  initialFields: FormField[];
  /** Keys whose identifier is fixed and cannot be removed. */
  anchorKeys?: readonly string[];
}

export function FormFieldsEditor({
  name = "formSchema",
  title,
  description,
  initialFields,
  anchorKeys = ["name"],
}: FormFieldsEditorProps) {
  const [fields, setFields] = useState<FormField[]>(initialFields);

  function updateField(index: number, patch: Partial<FormField>) {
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
    <section className="rounded-2xl border border-ink/10 bg-white p-4 sm:p-5">
      <input type="hidden" name={name} value={JSON.stringify({ fields })} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif-cn text-base font-bold">{title}</h2>
          <p className="mt-1 text-xs leading-relaxed text-ink/50">{description}</p>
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
          const isAnchor = anchorKeys.includes(field.key);
          return (
            <div key={index} className="rounded-xl border border-ink/10 bg-paper/60 p-3">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
                <label className="text-xs text-ink/55 lg:col-span-3">
                  字段标识
                  <input
                    value={field.key}
                    disabled={isAnchor}
                    onChange={(event) =>
                      updateField(index, {
                        key: event.target.value.replace(/[^a-zA-Z0-9_]/g, ""),
                      })
                    }
                    className={`mt-1 h-9 w-full rounded-lg border border-ink/15 px-2.5 text-sm text-ink outline-none focus:border-bamboo disabled:bg-ink/5 disabled:text-ink/45 ${
                      isAnchor ? "bg-ink/5" : "bg-white"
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
                      const type = event.target.value as FormFieldType;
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
                      disabled={isAnchor}
                      onChange={(event) => updateField(index, { required: event.target.checked })}
                      className="h-4 w-4 rounded border-ink/25 accent-bamboo"
                    />
                    必填
                  </label>
                  <button
                    type="button"
                    disabled={isAnchor || fields.length <= 1}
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
  );
}
