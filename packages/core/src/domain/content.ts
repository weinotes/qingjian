/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug) && slug.length <= 120;
}

/**
 * Best-effort ASCII slugifier. Returns an empty string when the input contains
 * no Latin letters or digits (e.g. a Chinese title), so callers can fall back
 * to a generated slug.
 */
export function slugifyAscii(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120)
    .replace(/-+$/g, "");
}

export function buildFallbackSlug(prefix: string, randomPart: string): string {
  const base = slugifyAscii(prefix) || "item";
  const suffix = randomPart.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 6);
  return `${base}-${suffix || "000000"}`;
}
