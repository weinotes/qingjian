/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Minimal RFC 4180-style CSV parser: supports quoted fields, escaped quotes,
 * commas/newlines inside quotes, CRLF or LF line endings and a UTF-8 BOM.
 */
export function parseCsv(input: string): string[][] {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else if (ch === "\r") {
      if (text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((cells) => cells.some((cell) => cell.trim().length > 0));
}

export type CsvValue = string | number | null | undefined;

function serializeCsvCell(value: CsvValue): string {
  const text = String(value ?? "");
  const spreadsheetSafe = /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${spreadsheetSafe.replace(/"/g, '""')}"`;
}

/**
 * Serializes rows as UTF-8-friendly RFC 4180 CSV and neutralizes spreadsheet
 * formulas. A UTF-8 BOM is included by default for reliable Excel imports.
 */
export function serializeCsv(
  rows: readonly (readonly CsvValue[])[],
  options: { bom?: boolean } = {},
): string {
  const body = rows.map((row) => row.map(serializeCsvCell).join(",")).join("\r\n");
  const prefix = options.bom === false ? "" : "\uFEFF";
  return `${prefix}${body}\r\n`;
}
