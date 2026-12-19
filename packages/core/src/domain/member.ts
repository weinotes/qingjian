/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

export function formatMemberNo(sequence: number, year: number): string {
  if (!Number.isInteger(sequence) || sequence <= 0) {
    throw new RangeError("sequence must be a positive integer");
  }
  return `QJ-${year}-${String(sequence).padStart(4, "0")}`;
}

/** Next unused `QJ-<year>-NNNN` number, derived from existing numbers of the same year. */
export function nextMemberNo(
  existing: readonly (string | null | undefined)[],
  year: number,
): string {
  let max = 0;
  for (const value of existing) {
    const match = /^QJ-(\d{4})-(\d+)$/.exec((value ?? "").trim());
    if (!match || match[1] !== String(year)) continue;
    const sequence = Number(match[2]);
    if (Number.isFinite(sequence) && sequence > max) max = sequence;
  }
  return formatMemberNo(max + 1, year);
}

/** Converts a yuan amount entered in a form (e.g. "120", "99.5") into fen. */
export function parseYuanToFen(input: string): number | null {
  const trimmed = input.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const [yuanPart, fenPart = ""] = trimmed.split(".");
  const yuan = Number(yuanPart);
  const fen = Number(fenPart.padEnd(2, "0"));
  if (!Number.isSafeInteger(yuan) || !Number.isSafeInteger(fen)) return null;
  return yuan * 100 + fen;
}

export function formatFenAsYuan(fen: number): string {
  return (fen / 100).toFixed(2);
}
