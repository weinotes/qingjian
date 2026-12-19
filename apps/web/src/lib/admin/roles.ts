/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Role } from "@qingjian/core";

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "系统管理员",
  secretary: "秘书处",
  finance: "财务",
  editor: "内容编辑",
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  super_admin: "全部权限，含系统设置与管理员管理",
  secretary: "会员审核、会员档案、活动与内容管理",
  finance: "会费订单查看与线下收款确认",
  editor: "文章、栏目、单页与媒体库管理",
};
