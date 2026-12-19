/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-10 items-center rounded-full border border-ink/15 px-5 text-sm font-medium text-ink/80 hover:bg-ink/5"
    >
      打印 / 保存为 PDF
    </button>
  );
}
