/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

export const WORK_TYPE_LABELS: Record<string, string> = {
  poetry: "诗词",
  calligraphy: "书法",
  painting: "绘画",
  other: "其他",
};

export const WORK_STATUS_LABELS: Record<string, string> = {
  pending: "待审核",
  published: "已发布",
  rejected: "未通过",
};

export function isWorkType(value: string | undefined | null): boolean {
  return Boolean(value && value in WORK_TYPE_LABELS);
}
