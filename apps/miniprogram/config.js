/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

// 小程序运行配置。
// 1. apiBase 填写站点正式域名（不要以 / 结尾），例如 https://www.example.org；
//    上线前须在微信公众平台「开发管理 → 服务器域名」把该域名加入 request 合法域名。
// 2. apiToken 填写后台「开放 API」页面生成的令牌（只读）。
module.exports = {
  apiBase: "https://your-domain.example",
  apiToken: "",
  timeout: 10000,
};
