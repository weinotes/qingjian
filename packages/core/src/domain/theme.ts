/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ThemePreset {
  id: string;
  label: string;
  hint: string;
  paper: string;
  ink: string;
}

export const THEME_PRESETS: readonly ThemePreset[] = [
  {
    id: "classic",
    label: "宣纸墨绿（默认）",
    hint: "米白纸底配墨绿文字，适合综合学术团体。",
    paper: "#f6f1e6",
    ink: "#1c1f23",
  },
  {
    id: "warm",
    label: "赭石暖纸",
    hint: "偏暖的赭色纸底与深棕文字，适合诗词书画类组织。",
    paper: "#f5eee0",
    ink: "#33231a",
  },
  {
    id: "ink",
    label: "素白墨黑",
    hint: "近白底配墨黑文字，阅读清爽。",
    paper: "#f8f7f3",
    ink: "#161719",
  },
];

export const DEFAULT_THEME_PRESET = THEME_PRESETS[0] as ThemePreset;

export function isThemePresetId(value: string | undefined | null): boolean {
  return THEME_PRESETS.some((preset) => preset.id === value);
}

export function getThemePreset(id: string | undefined | null): ThemePreset {
  return THEME_PRESETS.find((preset) => preset.id === id) ?? DEFAULT_THEME_PRESET;
}

/** Strips constructs that would escape or pull remote resources into the inline <style> element. */
export function normalizeCustomCss(input: string | undefined | null): string {
  return (input ?? "")
    .replace(/<\/style/gi, "<\\/style")
    .replace(/@import\b[^;]*(;|$)/gi, "")
    .trim()
    .slice(0, 5000);
}
