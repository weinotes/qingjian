/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import { useActionState, useState } from "react";

import type { OrgType } from "@qingjian/core";

import { saveSiteSettings, type SiteSettingsState } from "@/lib/admin/site-actions";
import type {
  BankTransferSettings,
  OrderExpirySettings,
  OrgPresetOption,
  SeoDefaults,
  SiteConfig,
} from "@/lib/site";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const textareaClass =
  "mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm leading-relaxed outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

const initialState: SiteSettingsState = { error: null, saved: false };

export function SiteSettingsForm({
  site,
  seo,
  bankTransfer,
  orderExpiry,
  presets,
  smtpConfigured,
  directoryEnabled,
  theme,
  themePresets,
}: {
  site: SiteConfig;
  seo: SeoDefaults;
  bankTransfer: BankTransferSettings;
  orderExpiry: OrderExpirySettings;
  presets: OrgPresetOption[];
  smtpConfigured: boolean;
  directoryEnabled: boolean;
  theme: { preset: string; customCss: string };
  themePresets: { id: string; label: string; hint: string }[];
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

      <section className="rounded-2xl border border-ink/10 bg-white/60 p-5 sm:p-6">
        <h2 className="font-serif-cn text-lg font-bold">SEO 默认项</h2>
        <p className="mt-1 text-sm text-ink/60">
          用于首页、浏览器标签页、搜索引擎摘要与 RSS 的默认信息；单篇文章和单页仍可单独覆盖。
        </p>
        <div className="mt-4 grid gap-4">
          <div>
            <label className={labelClass} htmlFor="seoTitle">
              默认标题
            </label>
            <input
              id="seoTitle"
              name="seoTitle"
              required
              maxLength={100}
              defaultValue={seo.title}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="seoDescription">
              默认描述
            </label>
            <textarea
              id="seoDescription"
              name="seoDescription"
              rows={3}
              maxLength={300}
              defaultValue={seo.description}
              className={textareaClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="seoKeywords">
              关键词（用逗号分隔）
            </label>
            <input
              id="seoKeywords"
              name="seoKeywords"
              maxLength={400}
              defaultValue={seo.keywords.join(", ")}
              className={inputClass}
              placeholder="例如：学会, 协会, 学术会议, 会员管理"
            />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-ink/10 bg-white/60 p-5 sm:p-6">
        <h2 className="font-serif-cn text-lg font-bold">订单超时设置</h2>
        <p className="mt-1 text-sm text-ink/60">
          未支付订单超过对应时长后由后台任务自动关闭；活动报名订单关闭时会同步取消待缴费报名、释放名额并递补候补。
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label className={labelClass} htmlFor="renewalMinutes">
              续费订单超时（分钟）
            </label>
            <input
              id="renewalMinutes"
              name="renewalMinutes"
              type="number"
              min={5}
              max={1440}
              required
              defaultValue={orderExpiry.renewalMinutes}
              className={inputClass}
            />
            <p className="mt-1 text-xs text-ink/50">范围 5–1440 分钟。</p>
          </div>
          <div>
            <label className={labelClass} htmlFor="admissionDays">
              入会订单超时（天）
            </label>
            <input
              id="admissionDays"
              name="admissionDays"
              type="number"
              min={1}
              max={90}
              required
              defaultValue={orderExpiry.admissionDays}
              className={inputClass}
            />
            <p className="mt-1 text-xs text-ink/50">范围 1–90 天。</p>
          </div>
          <div>
            <label className={labelClass} htmlFor="eventDays">
              活动报名订单超时（天）
            </label>
            <input
              id="eventDays"
              name="eventDays"
              type="number"
              min={1}
              max={90}
              required
              defaultValue={orderExpiry.eventDays}
              className={inputClass}
            />
            <p className="mt-1 text-xs text-ink/50">范围 1–90 天。</p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-ink/10 bg-white/60 p-5 sm:p-6">
        <h2 className="font-serif-cn text-lg font-bold">对公转账收款信息</h2>
        <p className="mt-1 text-sm text-ink/60">
          展示在会员会费订单的对公转账区域。留空时仍可在部署环境变量中配置。
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="bankAccountName">
              收款户名
            </label>
            <input
              id="bankAccountName"
              name="bankAccountName"
              maxLength={120}
              defaultValue={bankTransfer.accountName}
              className={inputClass}
              placeholder="例如：某某学会"
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="bankName">
              开户行
            </label>
            <input
              id="bankName"
              name="bankName"
              maxLength={120}
              defaultValue={bankTransfer.bankName}
              className={inputClass}
              placeholder="例如：中国工商银行北京分行"
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="bankAccountNo">
              银行账号
            </label>
            <input
              id="bankAccountNo"
              name="bankAccountNo"
              maxLength={80}
              defaultValue={bankTransfer.accountNo}
              className={inputClass}
              placeholder="请填写对公账号"
            />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-ink/10 bg-white/60 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif-cn text-lg font-bold">邮件通知</h2>
            <p className="mt-1 text-sm text-ink/60">
              SMTP 主机、账号与密码继续通过环境变量配置，避免敏感凭据写入数据库。
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              smtpConfigured ? "bg-bamboo/15 text-bamboo" : "bg-ink/10 text-ink/55"
            }`}
          >
            {smtpConfigured ? "SMTP 已配置" : "SMTP 未配置"}
          </span>
        </div>
        {smtpConfigured ? (
          <p className="mt-3 text-xs leading-relaxed text-ink/55">
            当前邮件通知已启用。修改 SMTP 配置后需要重启 Web 与 Worker 服务。
          </p>
        ) : (
          <p className="mt-3 text-xs leading-relaxed text-ink/55">
            当前仅发送站内通知。请在部署环境设置 SMTP_HOST、SMTP_PORT、SMTP_USER、SMTP_PASSWORD 与 SMTP_FROM。
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-ink/10 bg-white/60 p-4 sm:p-5">
        <h2 className="font-serif-cn text-base font-bold">外观主题</h2>
        <p className="mt-1 text-xs leading-relaxed text-ink/55">
          主题预设调整门户的纸底与文字颜色；强调色跟随组织类型自动变化。自定义 CSS 会附加到全站页面末尾，仅支持样式，不支持脚本。
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="themePreset">
              主题预设
            </label>
            <select
              id="themePreset"
              name="themePreset"
              defaultValue={theme.preset}
              className={inputClass}
            >
              {themePresets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-ink/50">
              {themePresets.find((item) => item.id === theme.preset)?.hint ?? ""}
            </p>
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="customCss">
              自定义 CSS（可选，最多 5000 字符）
            </label>
            <textarea
              id="customCss"
              name="customCss"
              rows={4}
              maxLength={5000}
              defaultValue={theme.customCss}
              placeholder="例如：.rich-text { letter-spacing: 0.02em; }"
              className={textareaClass}
            />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-ink/10 bg-white/60 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif-cn text-base font-bold">公开会员名录</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink/55">
              开启后在门户新增「会员名录」页面，仅展示有效会员的姓名、工作单位、职称与会员类型，不展示联系方式。默认关闭。
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm text-ink/80">
            <input
              type="checkbox"
              name="directoryEnabled"
              defaultChecked={directoryEnabled}
              className="h-4 w-4 rounded border-ink/25 accent-bamboo"
            />
            开启公开名录
          </label>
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
