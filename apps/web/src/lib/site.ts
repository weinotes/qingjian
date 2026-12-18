import {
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
