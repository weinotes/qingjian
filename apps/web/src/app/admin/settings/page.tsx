/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import { SiteSettingsForm } from "@/components/admin/site-settings-form";
import { THEME_PRESETS } from "@qingjian/core";

import { requireAdmin } from "@/lib/session";
import {
  getBankTransferSettings,
  getDirectorySettings,
  getOrderExpirySettings,
  getThemeSettings,
  getOrgPresetOptions,
  getSeoSettings,
  getSiteConfig,
} from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "系统设置 · 青简管理后台" };

export default async function AdminSettingsPage() {
  await requireAdmin("settings.manage");
  const [site, seo, bankTransfer, directory, theme, orderExpiry] = await Promise.all([
    getSiteConfig(),
    getSeoSettings(),
    getBankTransferSettings(),
    getDirectorySettings(),
    getThemeSettings(),
    getOrderExpirySettings(),
  ]);
  const presets = getOrgPresetOptions();
  const smtpConfigured = Boolean(process.env.SMTP_HOST?.trim());

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif-cn text-2xl font-bold">系统设置</h1>
          <p className="mt-1 text-sm text-ink/60">
            配置站点信息与组织类型预设，决定前台门户的术语、强调色与首页布局。
          </p>
        </div>
      </div>
      <div className="mt-6">
        <SiteSettingsForm
          site={site}
          seo={seo}
          bankTransfer={bankTransfer}
          orderExpiry={orderExpiry}
          presets={presets}
          smtpConfigured={smtpConfigured}
          directoryEnabled={directory.enabled}
          theme={theme}
          themePresets={THEME_PRESETS.map((item) => ({ id: item.id, label: item.label, hint: item.hint }))}
        />
      </div>
    </div>
  );
}
