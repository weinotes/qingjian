"use client";

import { useActionState } from "react";

import { initialActionState } from "@/lib/admin/action-state";
import { registerActivity } from "@/lib/activity/actions";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const textareaClass =
  "mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm leading-relaxed outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

export function ActivityRegisterForm({
  activityId,
  defaults,
}: {
  activityId: string;
  defaults: { name: string; phone: string; organization: string };
}) {
  const [state, formAction, pending] = useActionState(registerActivity, initialActionState);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="activityId" value={activityId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="name">
            姓名
          </label>
          <input id="name" name="name" required defaultValue={defaults.name} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="phone">
            联系电话
          </label>
          <input
            id="phone"
            name="phone"
            inputMode="tel"
            defaultValue={defaults.phone}
            className={inputClass}
          />
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass} htmlFor="organization">
            工作单位
          </label>
          <input
            id="organization"
            name="organization"
            defaultValue={defaults.organization}
            className={inputClass}
          />
        </div>
      </div>
      <div>
        <label className={labelClass} htmlFor="remark">
          备注（可选）
        </label>
        <textarea id="remark" name="remark" rows={2} className={textareaClass} />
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
