# App 与小程序技术方案（预留）

> 目标：现在不写客户端代码，但把接口、认证、共享代码与目录结构预留到位，确保未来用 TS 做 App 和小程序时不推倒重来。方案已定稿：**App 用 Expo（React Native）+ TypeScript，小程序用 Taro（React + TypeScript）**。

## 总体思路

**一套核心、一个 API、多个壳**：所有业务能力（会员、会费、报名、内容、通知）只存在于 `packages/core` 与 `/api/v1` 开放 API；Web、App、小程序都是 API 消费者。客户端只做展示、交互与平台能力适配，不承载业务规则。

```text
                 ┌─ apps/web（Next.js，已规划）
packages/core ──►├─ apps/mobile（Expo React Native，v0.3）
      │          ├─ apps/miniprogram（Taro React，v0.3）
   /api/v1       └─ 第三方 / 小程序
      ▲
      └── packages/shared（类型、Zod schema、常量）
          packages/api_client（类型安全 SDK）
          packages/tokens（设计 Token）
```

## 技术选型与理由

### App：Expo（React Native）+ TypeScript

- **同栈复用**：团队已是 React / Next 栈，组件思维、hooks、Zod schema、API SDK、设计 Token 直接复用，学习成本最低。
- **工程化成熟**：Expo Router 文件路由、EAS Build 云构建、EAS Update 热更新、expo-camera / expo-notifications 等原生模块齐全；需要接国内 SDK 时可 prebuild（CNG）生成原生工程。
- **国内落地注意**：
  - 推送不能只依赖 FCM：需通过 config plugin / prebuild 接入华为、小米、OPPO、vivo 厂商通道（或极光、个推等聚合服务）。
  - 上架需要软件著作权、App 备案、隐私政策；iOS 若提供第三方登录必须同时提供 Sign in with Apple。
  - App 登录方式：手机号验证码为主，微信开放平台移动应用 OAuth、Apple 登录为可选。

### 小程序：Taro（React + TypeScript）

- **同栈复用**：React 语法 + TS，可复用共享类型、API SDK、业务 hooks；一套代码可编译微信小程序，后续可扩展支付宝小程序、H5、鸿蒙。
- **为什么不用其他方案**：
  - WebView 嵌入 H5：审核受限、体验差，且无法自然使用微信登录、手机号快捷获取、微信支付、订阅消息等关键能力。
  - 原生小程序 + TS 作为首选：性能最好但需要重写全部 UI，会员 / 报名类页面动画轻量，收益不足以抵消双端维护成本。
- **风险对冲**：微信新能力在 Taro 的适配可能滞后——关键微信能力（登录、手机号、支付、订阅消息）允许写少量原生页面或通过条件编译桥接；若 Taro 维护风险恶化，可把核心页面降级为原生小程序 + TypeScript（微信官方支持），后端与 API 不受影响。
- **小程序功能边界**：会员登录与手机号绑定、续费支付、活动报名、活动 / 公告浏览、订阅消息通知、会员码；不做复杂后台管理。

### 其他终端

- **鸿蒙**：H5 在鸿蒙浏览器必须可用（归入响应式验收）；Taro 可编译鸿蒙端作为后续选项；React Native 的鸿蒙支持成熟度不足，不做承诺。
- **平板 / 折叠屏**：由响应式 Web 与 App 自适应覆盖（见 `08_responsive_and_multidevice.md`）。

## 现在就要做的预留（v0.1 起生效）

### 1. API 契约先行

- 所有面向会员与公众的能力必须暴露为 REST `/api/v1`（当前由 Next Route Handlers 承载，契约见 `docs/openapi.json` 并由 CI 契约测试校验；未来可迁 Hono 薄层），Next.js Server Actions 只用于管理后台第一方交互，**不得成为会员功能的唯一入口**。
- 路径版本化，字段只增不删；破坏性变更走 `/api/v2` 并保留兼容期。
- 统一分页、错误码、幂等键约定；客户端携带版本号，服务端支持最低版本检查。
- API 客户端 `packages/api_client`（由 OpenAPI 生成的类型安全 SDK）在开放 API 落地时同步建立，Web 也可复用。

### 2. 认证双轨

- Web 端：better-auth Cookie 会话（现状）。
- 客户端：Bearer Token（better-auth 的 token / bearer 插件），支持刷新与吊销；权限策略仍集中在 `core`，与 Web 共用同一套。
- 小程序：`wx.login` 换 openid / session，手机号快速绑定后与 `user` 账号合并；openid / unionid 绑定关系存于 better-auth `account` 或独立身份表（unionid 需微信开放平台绑定）。
- 预留登录方式：手机号 OTP、微信开放平台移动应用、Apple 登录；不引入第三方云认证。

### 3. 文件与媒体

- 上传能力提供 REST 端点（multipart 与对象存储预签名两种模式），RN / Taro 均可调用；不依赖浏览器表单或 Server Action。
- 图片 URL 统一由服务端按场景返回尺寸变体。

### 4. 支付与通知抽象

- 支付服务的下单接口抽象 `trade_type`：`native`（Web 桌面）、`jsapi`（微信内置浏览器 / 小程序）、`h5`（手机浏览器）、`app`（App 支付）；同一订单体系复用，不按端重写订单逻辑。
- 通知采用 channel adapter：站内、邮件、短信、微信订阅消息、App 推送（APNs / FCM / 厂商通道）。
- 预留 `device_token`（platform: ios / android / miniprogram）等模型，MVP 不建表。

### 5. 共享代码包（monorepo 目录预留）

```text
apps/
  web/              # Next.js
  worker/           # pg-boss
  mobile/           # Expo（v0.3 规划，尚未创建）
  miniprogram/      # 原生只读起步版（Taro 版本 v0.3 规划）
packages/
  core/             # 领域模型与业务服务（服务端）
  shared/           # 跨端类型、Zod schema、常量、纯函数
  api_client/       # 类型安全 API SDK（Token 存储可注入）
  tokens/           # 设计 Token（纯 TS 对象，Tailwind 与 RN 共用）
  ui/               # Web UI 组件（不强行跨端复用 UI）
docs/
```

- RN 与 Taro 不直接消费 Tailwind 类名，只消费 `packages/tokens` 导出的颜色、间距、字号、圆角等纯数据。
- 跨端 UI 不强行复用：共享 token 与交互规范，各端用符合本端习惯的组件实现。

### 6. 深链与分享参数

- 公开内容与活动使用稳定 URL；活动、报名页预留二维码 / 小程序码入口参数，H5 与小程序可互跳落地。

## 分期与验证

| 阶段 | 内容 |
| --- | --- |
| v0.1 | 仅落实预留规则：`core` 解耦、`/api/v1` 路径约定、`packages/shared`、token 认证能力设计；不建客户端工程 |
| v0.2 | PWA（添加到主屏幕 + 离线壳）；内部用 `/api/v1` 自验契约（Web 可先切部分读接口） |
| v0.3 | **小程序优先上线**（Taro）：会员登录、续费、报名、公告、订阅消息；同期发布开放 API 与 Webhook |
| v0.3+ | App（Expo）：会员中心、支付、报名、推送、凭证拍照上传；按小程序验证后的真实诉求排优先级 |

先小程序后 App 的原因：学会用户几乎都在微信内，小程序无安装门槛、分享和支付路径最短；App 上架成本（备案、软著、审核）更高，等高频使用场景验证后再投入。

## 合规预留（非技术）

- 小程序：主体认证、小程序备案、业务域名与服务器域名白名单、隐私协议与用户信息授权说明。
- App：工信部 App 备案、软件著作权、应用商店隐私合规检查、权限最小化（相机、相册按需申请）。
- 微信开放能力：开放平台账号绑定与 unionid 打通、微信支付商户号复用（同一商户号支持多种 trade_type）。

## 已交付的起步版本（原生只读小程序）

在 Taro 与 Expo 工程启动前，仓库已提供一个免构建的原生微信小程序起步版：`apps/miniprogram`。它通过 `/api/v1` 展示首页（站点信息、最新公告、近期活动、征文入口）、文章列表与详情、活动列表、征文列表与详情，配置 `config.js` 中的站点域名与后台「开放 API」令牌即可在微信开发者工具中运行。会员登录、报名、缴费、订阅消息与 Taro 迁移仍按本文后续规划推进。
