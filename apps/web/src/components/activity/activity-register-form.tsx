/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import { useActionState } from "react";

import type { ActivityRegistrationField } from "@qingjian/core";

import { initialActionState } from "@/lib/admin/action-state";
import { registerActivity } from "@/lib/activity/actions";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const textareaClass =
  "mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm leading-relaxed outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

export function ActivityRegisterForm({
  activityId,
  fields,
  defaults,
}: {
  activityId: string;
  fields: ActivityRegistrationField[];
  defaults: Record<string, string>;
}) {
  const [state, formAction, pending] = useActionState(registerActivity, initialActionState);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="activityId" value={activityId} />
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) => {
          const id = `field-${field.key}`;
          const name = `field_${field.key}`;
          const defaultValue = defaults[field.key] ?? "";
          const label = (
            <label className={labelClass} htmlFor={id}>
              {field.label}
              {field.required ? <span className="ml-0.5 text-cinnabar">*</span> : null}
            </label>
          );

          if (field.type === "textarea") {
            return (
              <div key={field.key} className="sm:col-span-2">
                {label}
                <textarea
                  id={id}
                  name={name}
                  rows={2}
                  required={field.required}
                  defaultValue={defaultValue}
                  className={textareaClass}
                />
              </div>
            );
          }
          if (field.type === "select") {
            return (
              <div key={field.key}>
                {label}
                <select
                  id={id}
                  name={name}
                  required={field.required}
                  defaultValue={defaultValue}
                  className={inputClass}
                >
                  <option value="">请选择</option>
                  {(field.options ?? []).map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
            );
          }

          return (
            <div key={field.key}>
              {label}
              <input
                id={id}
                name={name}
                type={field.type === "text" ? "text" : field.type}
                inputMode={field.type === "tel" ? "tel" : field.type === "number" ? "numeric" : undefined}
                required={field.required}
                defaultValue={defaultValue}
                className={inputClass}
              />
            </div>
          );
        })}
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
        {pending ? "提交中…" : "提交报名"}
      </button>
    </form>
  );
}
