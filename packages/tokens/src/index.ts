/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

export const colors = {
  ink: "#1C1F23",
  paper: "#F6F1E6",
  palaceRed: "#9E2A2B",
  gold: "#B08A4A",
  cinnabar: "#B5483A",
} as const;

export const radii = {
  sm: "6px",
  md: "10px",
  lg: "16px",
  full: "999px",
} as const;

export const fontStacks = {
  serif: "'Songti SC','STSong','Noto Serif CJK SC','Source Han Serif SC',serif",
  sans: "-apple-system,'Segoe UI','Helvetica Neue',Arial,sans-serif",
} as const;

export type BrandColor = keyof typeof colors;
