/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

export type LinkValidation = { ok: true; value: string | null } | { ok: false; error: string };

/** Accepts empty, internal absolute paths (single slash) or http(s) URLs. */
export function normalizeBannerLink(raw: string): LinkValidation {
  const value = raw.trim();
  if (!value) return { ok: true, value: null };
  if (value.length > 500) return { ok: false, error: "链接过长（最多 500 字符）。" };
  if (/^https?:\/\//i.test(value)) return { ok: true, value };
  if (value.startsWith("/") && !value.startsWith("//")) return { ok: true, value };
  return { ok: false, error: "链接仅支持站内路径（以 / 开头）或 http(s) 地址。" };
}
