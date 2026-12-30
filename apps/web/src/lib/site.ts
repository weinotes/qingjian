/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ORG_SITE_TEMPLATES,
  isThemePresetId,
  normalizeCustomCss,
  buildPresetPages,
  eq,
  getOrgPreset,
  isOrgType,
  ORG_TYPES,
  setting,
  type OrgProfileDefaults,
  type OrgTerms,
  type OrgType,
} from "@qingjian/core";

import { getDb } from "./db";

export interface SiteConfig extends OrgProfileDefaults {
  type: OrgType;
}

export interface SeoDefaults {
  title: string;
  description: string;
  keywords: string[];
}

export interface BankTransferSettings {
  accountName: string;
  bankName: string;
  accountNo: string;
}

export interface OrgPresetOption {
  type: OrgType;
  label: string;
  hint: string;
  accent: string;
  terms: OrgTerms;
  defaults: OrgProfileDefaults;
  categoryNames: string[];
  pageTitles: string[];
}

export interface OrgTemplateOption {
  id: string;
  label: string;
  hint: string;
  type: OrgType;
  defaults: OrgProfileDefaults;
  seoDescription: string;
  seoKeywords: string[];
  categoryNames: string[];
  pageTitles: string[];
}

function envValue(key: string): string | undefined {
  const value = process.env[key];
  return value && value.trim().length > 0 ? value : undefined;
}

/** Default org profile for a type, with ORG_* environment variables taking precedence. */
export function getOrgDefaults(type: OrgType): OrgProfileDefaults {
  const preset = getOrgPreset(type).profile;
  return {
    name: envValue("ORG_NAME") ?? preset.name,
    englishName: envValue("ORG_ENGLISH_NAME") ?? preset.englishName,
    slogan: envValue("ORG_SLOGAN") ?? preset.slogan,
    description: envValue("ORG_DESCRIPTION") ?? preset.description,
    address: envValue("ORG_ADDRESS") ?? preset.address,
    email: envValue("ORG_EMAIL") ?? preset.email,
    phone: envValue("ORG_PHONE") ?? preset.phone,
    icp: envValue("ORG_ICP") ?? preset.icp,
  };
}

function defaults(): SiteConfig {
  const envType = process.env.ORG_TYPE;
  const type: OrgType = isOrgType(envType) ? envType : "society";
  return { type, ...getOrgDefaults(type) };
}

/**
 * Organisation profile shown on the public portal. Reads the `setting` row
 * `org.profile` if present, falling back to type presets and ORG_* environment
 * variables.
 */
export async function getSiteConfig(): Promise<SiteConfig> {
  const base = defaults();
  try {
    const rows = await getDb().select().from(setting).where(eq(setting.key, "org.profile"));
    const stored = rows[0]?.value as Partial<SiteConfig> | undefined;
    if (!stored) return base;
    const merged: SiteConfig = { ...base, ...stored };
    if (!isOrgType(merged.type)) merged.type = base.type;
    return merged;
  } catch {
    return base;
  }
}

export interface DirectorySettings {
  enabled: boolean;
}

export interface OrderExpirySettings {
  renewalMinutes: number;
  admissionDays: number;
  eventDays: number;
}

export const DEFAULT_ORDER_EXPIRY: OrderExpirySettings = {
  renewalMinutes: 60,
  admissionDays: 7,
  eventDays: 3,
};

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(num) && num >= min && num <= max ? Math.trunc(num) : fallback;
}

/** Pending-order expiry durations (admin-configurable, read from the `order.expiry` setting). */
export async function getOrderExpirySettings(): Promise<OrderExpirySettings> {
  try {
    const rows = await getDb().select().from(setting).where(eq(setting.key, "order.expiry"));
    const stored = rows[0]?.value as Partial<OrderExpirySettings> | undefined;
    if (!stored) return DEFAULT_ORDER_EXPIRY;
    return {
      renewalMinutes: clampInt(
        stored.renewalMinutes,
        5,
        1440,
        DEFAULT_ORDER_EXPIRY.renewalMinutes,
      ),
      admissionDays: clampInt(stored.admissionDays, 1, 90, DEFAULT_ORDER_EXPIRY.admissionDays),
      eventDays: clampInt(stored.eventDays, 1, 90, DEFAULT_ORDER_EXPIRY.eventDays),
    };
  } catch {
    return DEFAULT_ORDER_EXPIRY;
  }
}

export interface ThemeSettings {
  preset: string;
  customCss: string;
}

export async function getThemeSettings(): Promise<ThemeSettings> {
  try {
    const rows = await getDb().select().from(setting).where(eq(setting.key, "site.theme"));
    const stored = rows[0]?.value as Partial<ThemeSettings> | undefined;
    return {
      preset: isThemePresetId(stored?.preset) ? (stored?.preset as string) : "classic",
      customCss: typeof stored?.customCss === "string" ? normalizeCustomCss(stored.customCss) : "",
    };
  } catch {
    return { preset: "classic", customCss: "" };
  }
}

export async function getDirectorySettings(): Promise<DirectorySettings> {
  try {
    const rows = await getDb().select().from(setting).where(eq(setting.key, "public.directory"));
    const stored = rows[0]?.value as Partial<DirectorySettings> | undefined;
    return { enabled: stored?.enabled === true };
  } catch {
    return { enabled: false };
  }
}

/** 组织类型对应的通用称呼（学会 / 协会 / 研究会 / 机构）。 */
export async function getOrgTerm(): Promise<string> {
  const site = await getSiteConfig();
  return getOrgPreset(site.type).terms.shortName;
}

function defaultSeo(site: SiteConfig): SeoDefaults {
  return {
    title: `${site.name} — ${site.slogan}`,
    description: site.description,
    keywords: ["学会", "协会", "研究会", "学术团体", "会员管理", "会费", "活动报名"],
  };
}

export async function getSeoSettings(): Promise<SeoDefaults> {
  const site = await getSiteConfig();
  const fallback = defaultSeo(site);
  try {
    const rows = await getDb().select().from(setting).where(eq(setting.key, "site.seo"));
    const stored = rows[0]?.value as Partial<SeoDefaults> | undefined;
    if (!stored) return fallback;
    return {
      title: typeof stored.title === "string" ? stored.title : fallback.title,
      description:
        typeof stored.description === "string" ? stored.description : fallback.description,
      keywords: Array.isArray(stored.keywords)
        ? stored.keywords.filter((item): item is string => typeof item === "string")
        : fallback.keywords,
    };
  } catch {
    return fallback;
  }
}

export async function getBankTransferSettings(): Promise<BankTransferSettings> {
  const fallback: BankTransferSettings = {
    accountName: envValue("BANK_TRANSFER_ACCOUNT_NAME") ?? "",
    bankName: envValue("BANK_TRANSFER_BANK_NAME") ?? "",
    accountNo: envValue("BANK_TRANSFER_ACCOUNT_NO") ?? "",
  };
  try {
    const rows = await getDb().select().from(setting).where(eq(setting.key, "payment.bank_transfer"));
    const stored = rows[0]?.value as Partial<BankTransferSettings> | undefined;
    if (!stored) return fallback;
    return {
      accountName:
        typeof stored.accountName === "string" ? stored.accountName : fallback.accountName,
      bankName: typeof stored.bankName === "string" ? stored.bankName : fallback.bankName,
      accountNo: typeof stored.accountNo === "string" ? stored.accountNo : fallback.accountNo,
    };
  } catch {
    return fallback;
  }
}

export function getOrgPresetOptions(): OrgPresetOption[] {
  return ORG_TYPES.map((type) => {
    const preset = getOrgPreset(type);
    const defaults = getOrgDefaults(type);
    return {
      type,
      label: preset.label,
      hint: preset.hint,
      accent: preset.accent,
      terms: preset.terms,
      defaults,
      categoryNames: preset.categories.map((item) => item.name),
      pageTitles: buildPresetPages(type, defaults.name, defaults.slogan).map((item) => item.title),
    };
  });
}

export function getOrgTemplateOptions(): OrgTemplateOption[] {
  return ORG_SITE_TEMPLATES.map((template) => ({
    id: template.id,
    label: template.label,
    hint: template.hint,
    type: template.type,
    defaults: { ...template.profile },
    seoDescription: template.seoDescription,
    seoKeywords: [...template.seoKeywords],
    categoryNames: template.categories.map((item) => item.name),
    pageTitles: template.pages.map((item) => item.title),
  }));
}
