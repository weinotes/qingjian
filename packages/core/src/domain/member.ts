export function formatMemberNo(sequence: number, year: number): string {
  if (!Number.isInteger(sequence) || sequence <= 0) {
    throw new RangeError("sequence must be a positive integer");
  }
  return `QJ-${year}-${String(sequence).padStart(4, "0")}`;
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
