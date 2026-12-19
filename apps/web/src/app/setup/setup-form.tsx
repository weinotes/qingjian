/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import { useActionState, useState } from "react";

import type { OrgType } from "@qingjian/core";

import { completeSetup } from "@/lib/setup-actions";
import type { OrgPresetOption, OrgTemplateOption } from "@/lib/site";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const textareaClass =
  "mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm leading-relaxed outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

interface ProfileFields {
  name: string;
  englishName: string;
  slogan: string;
  description: string;
  address: string;
  email: string;
  phone: string;
  icp: string;
}

function fieldsFromPreset(preset: OrgPresetOption): ProfileFields {
  return { ...preset.defaults };
}

export function SetupForm({
  presets,
  templates,
}: {
  presets: OrgPresetOption[];
  templates: OrgTemplateOption[];
}) {
  const [state, formAction, pending] = useActionState(completeSetup, { error: null });
  const firstTemplate = templates[0];
  const first =
    presets.find((item) => item.type === firstTemplate?.type) ?? presets[0];
  const [templateId, setTemplateId] = useState(firstTemplate?.id ?? "");
  const [type, setType] = useState<OrgType>(firstTemplate?.type ?? first?.type ?? "society");
  const [profile, setProfile] = useState<ProfileFields>(() =>
    firstTemplate
      ? { ...firstTemplate.defaults }
      : first
      ? fieldsFromPreset(first)
      : { name: "", englishName: "", slogan: "", description: "", address: "", email: "", phone: "", icp: "" },
  );

  const activeTemplate = templates.find((item) => item.id === templateId);
  const activePreset = presets.find((item) => item.type === type) ?? first;
  if (!activePreset) return null;
  const previousDefaults = activeTemplate?.defaults ?? activePreset.defaults;

  function selectTemplate(next: string) {
    setTemplateId(next);
    const template = templates.find((item) => item.id === next);
    if (!template) return;
    setType(template.type);
    setProfile({ ...template.defaults });
  }

  function selectType(next: OrgType) {
    if (next === type && !templateId) return;
    const upcoming = presets.find((item) => item.type === next);
    if (!upcoming) return;
    setProfile((current) => ({
      ...current,
      name:
        current.name === previousDefaults.name || current.name.trim() === ""
          ? upcoming.defaults.name
          : current.name,
      englishName:
        current.englishName === previousDefaults.englishName || current.englishName.trim() === ""
          ? upcoming.defaults.englishName
          : current.englishName,
      slogan:
        current.slogan === previousDefaults.slogan || current.slogan.trim() === ""
          ? upcoming.defaults.slogan
          : current.slogan,
      description:
        current.description === previousDefaults.description || current.description.trim() === ""
          ? upcoming.defaults.description
          : current.description,
    }));
    setTemplateId("");
    setType(next);
  }

  function update<K extends keyof ProfileFields>(key: K, value: ProfileFields[K]) {
    setProfile((current) => ({ ...current, [key]: value }));
  }

  return (
    <form action={formAction} className="space-y-8">
      <input type="hidden" name="templateId" value={templateId} />
      <input type="hidden" name="orgType" value={type} />

      <section>
        <h2 className="font-serif-cn text-lg font-bold">1. 快速模板</h2>
        <p className="mt-1 text-sm text-ink/60">
          可直接套用已配置好的组织模板。模板只预置站点名称、SEO、栏目与待完善单页，不会公开未经确认的领导名单或联系方式。
        </p>
        <div className="mt-4">
          <label className={labelClass} htmlFor="templateId">
            站点模板
          </label>
          <select
            id="templateId"
            value={templateId}
            onChange={(event) => selectTemplate(event.target.value)}
            className={inputClass}
          >
            <option value="">自定义站点（按组织类型使用通用预设）</option>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.label}
              </option>
            ))}
          </select>
          {activeTemplate ? (
            <p className="mt-2 rounded-xl bg-bamboo/10 px-3 py-2 text-xs leading-relaxed text-bamboo">
              {activeTemplate.hint}
            </p>
          ) : (
            <p className="mt-2 text-xs text-ink/50">
              未选择专属模板时，系统仅按组织类型生成通用栏目和章程框架。
            </p>
          )}
        </div>
      </section>

      <section>
        <h2 className="font-serif-cn text-lg font-bold">2. 选择组织类型</h2>
        <p className="mt-1 text-sm text-ink/60">
          不同类型会自动切换前台术语、强调色、首页区块顺序，并预置对应的默认栏目与单页；内容数据保存在同一套系统里，之后可在后台随时调整。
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
                  onChange={() => selectType(preset.type)}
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
            <span className="font-medium text-ink/80">前台术语预览：</span>
            概况标题「{activePreset.terms.profileTitle}」· 活动栏目「{activePreset.terms.activityTitle}」·
            动态栏目「{activePreset.terms.newsTitle}」
          </p>
          <p className="mt-1.5">
            <span className="font-medium text-ink/80">默认栏目：</span>
            {(activeTemplate?.categoryNames ?? activePreset.categoryNames).join("、")}
          </p>
          <p className="mt-1.5">
            <span className="font-medium text-ink/80">默认单页：</span>
            {(activeTemplate?.pageTitles ?? activePreset.pageTitles).join("、")}
          </p>
        </div>
      </section>

      <section>
        <h2 className="font-serif-cn text-lg font-bold">3. 站点信息</h2>
        <p className="mt-1 text-sm text-ink/60">展示在前台门户的页头、页脚与概况卡片，可在后台「系统设置」中修改。</p>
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
              value={profile.name}
              onChange={(event) => update("name", event.target.value)}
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
              value={profile.englishName}
              onChange={(event) => update("englishName", event.target.value)}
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
              value={profile.slogan}
              onChange={(event) => update("slogan", event.target.value)}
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
              value={profile.description}
              onChange={(event) => update("description", event.target.value)}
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
              value={profile.address}
              onChange={(event) => update("address", event.target.value)}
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
              value={profile.email}
              onChange={(event) => update("email", event.target.value)}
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
              value={profile.phone}
              onChange={(event) => update("phone", event.target.value)}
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
              value={profile.icp}
              onChange={(event) => update("icp", event.target.value)}
              className={inputClass}
              placeholder="例如：京ICP备00000000号"
            />
          </div>
        </div>
      </section>

      <section>
        <h2 className="font-serif-cn text-lg font-bold">4. 管理员账号</h2>
        <p className="mt-1 text-sm text-ink/60">该账号拥有系统管理员权限，创建后可进入后台配置其余功能。</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="adminName">
              姓名
            </label>
            <input
              id="adminName"
              name="adminName"
              required
              maxLength={80}
              defaultValue="系统管理员"
              autoComplete="name"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="adminEmail">
              登录邮箱
            </label>
            <input
              id="adminEmail"
              name="adminEmail"
              type="email"
              required
              autoComplete="email"
              placeholder="admin@example.org"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="adminPassword">
              密码（至少 8 位）
            </label>
            <input
              id="adminPassword"
              name="adminPassword"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className={inputClass}
            />
          </div>
        </div>
      </section>

      {state.error ? (
        <p className="rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 w-full items-center justify-center rounded-full bg-ink text-sm font-semibold text-paper transition-colors hover:bg-ink/90 disabled:opacity-60 sm:w-auto sm:px-8"
      >
        {pending ? "正在初始化…" : "完成安装并创建管理员"}
      </button>
    </form>
  );
}
