"use client";

import { useActionState, useState } from "react";

import type { OrgType } from "@qingjian/core";

import { saveSiteSettings, type SiteSettingsState } from "@/lib/admin/site-actions";
import type { OrgPresetOption, SiteConfig } from "@/lib/site";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const textareaClass =
  "mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm leading-relaxed outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

const initialState: SiteSettingsState = { error: null, saved: false };

export function SiteSettingsForm({
  site,
  presets,
}: {
  site: SiteConfig;
  presets: OrgPresetOption[];
}) {
  const [state, formAction, pending] = useActionState(saveSiteSettings, initialState);
  const [type, setType] = useState<OrgType>(site.type);
  const activePreset = presets.find((item) => item.type === type) ?? presets[0];
  if (!activePreset) return null;

  return (
    <form action={formAction} className="space-y-8">
      <input type="hidden" name="orgType" value={type} />

      <section className="rounded-2xl border border-ink/10 bg-white/60 p-5 sm:p-6">
        <h2 className="font-serif-cn text-lg font-bold">组织类型与布局预设</h2>
        <p className="mt-1 text-sm text-ink/60">
          选择组织类型后，前台会自动切换术语、强调色与首页区块顺序。切换类型不会删除或修改已有的栏目、文章与单页。
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {presets.map((preset) => {
            const checked = preset.type === type;
            return (
              <label
                key={preset.type}
                className={`flex cursor-pointer gap-3 rounded-2xl border p-4 transition ${
                  checked
                    ? "border-bamboo bg-bamboo/5 ring-2 ring-bamboo/20"
                    : "border-ink/12 bg-white hover:border-ink/25"
                }`}
              >
                <input
                  type="radio"
                  name="orgTypeChoice"
                  value={preset.type}
                  checked={checked}
                  onChange={() => setType(preset.type)}
                  className="sr-only"
                />
                <span
                  aria-hidden
                  className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    checked ? "border-bamboo" : "border-ink/30"
                  }`}
                >
                  {checked ? <span className="h-2 w-2 rounded-full bg-bamboo" /> : null}
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="font-serif-cn text-base font-bold">{preset.label}</span>
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: preset.accent }}
                      aria-hidden
                    />
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-ink/60">{preset.hint}</span>
                </span>
              </label>
            );
          })}
        </div>
        <div className="mt-4 rounded-2xl bg-paper/70 p-4 text-xs leading-relaxed text-ink/65">
          <p>
            <span className="font-medium text-ink/80">当前预设术语：</span>
            概况标题「{activePreset.terms.profileTitle}」· 活动栏目「{activePreset.terms.activityTitle}」·
            动态栏目「{activePreset.terms.newsTitle}」
          </p>
          <p className="mt-1.5">
            <span className="font-medium text-ink/80">首页区块顺序：</span>
            {activePreset.terms.activityTitle}与{activePreset.terms.newsTitle}等区块按该类型预设编排。
          </p>
          <p className="mt-1.5">
            <span className="font-medium text-ink/80">该类型默认栏目与单页（仅新装时自动创建）：</span>
            {activePreset.categoryNames.join("、")}；{activePreset.pageTitles.join("、")}
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-ink/10 bg-white/60 p-5 sm:p-6">
        <h2 className="font-serif-cn text-lg font-bold">站点信息</h2>
        <p className="mt-1 text-sm text-ink/60">展示在前台门户的页头、页脚、概况卡片与联系我们。</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="orgName">
              组织名称
            </label>
            <input
              id="orgName"
              name="orgName"
              required
              maxLength={80}
              defaultValue={site.name}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="orgEnglishName">
              英文名称
            </label>
            <input
              id="orgEnglishName"
              name="orgEnglishName"
              maxLength={120}
              defaultValue={site.englishName}
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="orgSlogan">
              标语
            </label>
            <input
              id="orgSlogan"
              name="orgSlogan"
              maxLength={120}
              defaultValue={site.slogan}
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="orgDescription">
              简介
            </label>
            <textarea
              id="orgDescription"
              name="orgDescription"
              rows={3}
              maxLength={2000}
              defaultValue={site.description}
              className={textareaClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="orgAddress">
              通讯地址
            </label>
            <input
              id="orgAddress"
              name="orgAddress"
              maxLength={200}
              defaultValue={site.address}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="orgEmail">
              联系邮箱
            </label>
            <input
              id="orgEmail"
              name="orgEmail"
              type="email"
              maxLength={200}
              defaultValue={site.email}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="orgPhone">
              联系电话
            </label>
            <input
              id="orgPhone"
              name="orgPhone"
              maxLength={60}
              defaultValue={site.phone}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="orgIcp">
              ICP 备案号（可选）
            </label>
            <input
              id="orgIcp"
              name="orgIcp"
              maxLength={80}
              defaultValue={site.icp}
              className={inputClass}
              placeholder="例如：京ICP备00000000号"
            />
          </div>
        </div>
      </section>

      {state.error ? (
        <p className="rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          {state.error}
        </p>
      ) : null}
      {state.saved ? (
        <p className="rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo" role="status">
          保存成功，前台门户已同步更新。
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-7 text-sm font-semibold text-paper transition-colors hover:bg-ink/90 disabled:opacity-60"
      >
        {pending ? "保存中…" : "保存设置"}
      </button>
    </form>
  );
}
