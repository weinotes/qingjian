# 青简 · 微信小程序（只读基础版）

原生微信小程序（免构建，WXML/WXSS/JS），通过站点开放 API `/api/v1` 展示官网内容：

- 首页：站点信息、最新公告、近期活动、征文入口
- 文章与公告列表、文章详情（富文本渲染）
- 活动列表（时间、地点、形式、报名费）
- 征文列表与征文详情

投稿、报名、缴费、会员中心等需要登录的操作请引导访问官网（Web 端在微信内置浏览器中可完整使用）。本小程序不需要也不应保存会员账号密码。

## 配置

编辑 `config.js`：

```js
module.exports = {
  apiBase: "https://www.example.org", // 站点正式域名，不要以 / 结尾
  apiToken: "qj_...", // 后台「开放 API」页面生成的令牌（只读）
  timeout: 10000,
};
```

1. 在管理后台「开放 API」页生成令牌（明文只显示一次），填入 `apiToken`。
2. 在微信公众平台「开发管理 → 开发设置 → 服务器域名」把 `apiBase` 的域名加入 **request 合法域名**（需 HTTPS 且已完成备案）。
3. 使用微信开发者工具导入本目录；`project.config.json` 中的 `appid` 目前是 `touristappid`（测试号），正式发布前替换为小程序实际 AppID，并按平台要求上传隐私协议与类目信息。

本地联调时可在开发者工具「详情 → 本地设置」勾选「不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书」，并把 `apiBase` 指向本机隧道地址。

## 安全说明

- 令牌是只读的，只能访问公开内容；会员专属内容与会员个人信息不会经由 `/api/v1` 暴露。
- 小程序包会被用户下载，`config.js` 中的令牌等同公开可见。若站点内容不希望被任意抓取，建议在网关层按需限制来源，或在令牌泄露时立即在后台重置。
- 本小程序无需登录，若后续要接入会员登录、报名或支付，建议按 `docs/09_app_and_miniprogram_plan.md` 规划使用 `wx.login` + 手机号绑定换取会员 Token，不要把长期令牌下发到客户端。

## 目录

```text
apps/miniprogram
├── app.js / app.json / app.wxss
├── config.js
├── utils/api.js          # wx.request 封装，附 Bearer 令牌与错误处理
├── pages/index           # 首页
├── pages/posts / post    # 文章列表与详情
├── pages/activities      # 活动列表
├── pages/papers / paper  # 征文列表与详情
└── project.config.json / sitemap.json
```

## 后续（未包含在本基础版）

- 会员登录（`wx.login` + 手机号绑定）、活动报名、会费续费与微信支付、订阅消息提醒
- 迁移到 Taro（React + TypeScript）以复用共享类型与多端编译（见 `docs/09_app_and_miniprogram_plan.md`）
