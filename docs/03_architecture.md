# 技术架构

> 本文记录 Qingjian 的技术选型、代码组织与关键架构决策。选型已定稿，后续开发默认沿用，不再反复论证。

## 架构原则

1. **单体优先**：一个部署单元解决门户 + 后台 + 任务，运维面越小越好。
2. **领域逻辑与框架解耦**：业务规则、数据模型、权限策略放在独立 `core` 包，不依赖 Next.js API，为将来开放 API 留后路。
3. **低配可跑**：默认配置面向 2C4G 单机，内存预算与性能约束写进文档。
4. **可移植的数据库层**：以 PostgreSQL 为准，避免绑定专有特性，为极小规模场景保留 SQLite 适配可能（非 MVP 承诺）。
5. **升级不丢数据**：迁移策略从第一天就按「向前兼容」设计。

## 技术栈

| 层面 | 选型 | 说明 |
| --- | --- | --- |
| 全栈框架 | Next.js（App Router） | 公开门户 SSR/静态化 + 管理后台同仓；Server Actions 承载表单与业务写入 |
| 语言 | TypeScript（strict） | 前后端与 `core` 共享类型 |
| 数据库 | PostgreSQL | 事务、JSONB、全文检索能力足够社团业务量级 |
| ORM / 迁移 | Drizzle ORM + drizzle-kit | SQL 友好、类型安全、迁移文件可控 |
| 认证 | better-auth | 自托管、支持邮箱/手机号 OTP、OAuth 自定义 provider、TOTP 双因素 |
| 后台任务 | pg-boss | 基于 PostgreSQL 的队列，不引入 Redis |
| 校验 | Zod | 表单、环境变量、API 入参统一校验 |
| 包管理与构建 | pnpm + Turborepo | monorepo 依赖管理与增量构建（禁止 npm / yarn） |
| 样式与 UI | Tailwind CSS + 共享组件包 | 具体组件方案开发前在 `packages/ui` 定稿 |
| 部署 | Docker Compose + Caddy | 一键部署；Caddy 自动 HTTPS |
| 运行时 | Node.js LTS | 容器内固定大版本 |

## 关键决策记录（ADR 摘要）

| 决策 | 结论 | 理由 |
| --- | --- | --- |
| PHP vs TS 全栈 | 选 TS 全栈 | 产品护城河是会费、换届、评审等复杂业务，TS 类型安全与前后端共享 schema 收益更大；运维短板用 Docker 一键部署补齐 |
| Nest + Next 双进程 vs 下一体 | 选下一体 | 双进程意味着两套鉴权与类型边界、多一个容器与一倍内存，小机构 2C4G 吃力；只有确定首日就要开放 API 才值得拆 |
| Nest 单体 vs Next 单体 | 选 Next 单体 | 80% 页面是强依赖 SEO 的公开门户，Next 的 SSR / 静态化最自然；后台复杂交互用 React 组件即可覆盖 |
| 任务队列 | pg-boss 而非 BullMQ + Redis | 少一个组件，部署与备份都更简单；社团业务的任务并发量很低 |
| 邮件 / 短信 | 适配器接口 | 默认 SMTP；短信作为可选通道，不强制申请 |
| 数据库支持 | 先只做 PostgreSQL | 避免双数据库带来的迁移与测试负担；SQLite 仅作为后续评估项 |

## 仓库结构

```text
qingjian/
├── apps/
│   ├── web/              # Next.js 应用：公开门户、会员中心、管理后台、路由处理器
│   ├── worker/           # pg-boss 消费进程：定时任务、支付对账、通知发送
│   ├── mobile/           # （v0.3 预留）Expo React Native App
│   └── miniprogram/      # （v0.3 预留）Taro 微信小程序
├── packages/
│   ├── core/             # 领域模型、Drizzle schema、业务服务、权限策略（不依赖 Next）
│   ├── shared/           # （预留）跨端类型、Zod schema、常量与纯函数
│   ├── api_client/       # （预留）类型安全 API SDK
│   ├── tokens/           # （预留）设计 Token，Web 与 RN 共用
│   ├── config/           # 共享 tsconfig、lint、环境变量 schema
│   └── ui/               # 共享 UI 组件
├── deploy/
│   ├── docker-compose.yml
│   ├── Caddyfile
│   └── scripts/          # 备份、恢复、升级脚本
├── assets/branding/      # Logo 与视觉识别 SVG 资产
├── docs/                 # 项目文档
├── CHANGELOG.md
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md
├── SECURITY.md
├── NOTICE
└── LICENSE
```

命名约定：目录与文件名统一小写 + 下划线（如 `member_types`），禁止连字符；包名与既有 README 文件名例外。

## 运行时视图

```text
浏览器
  │
  ▼
Caddy（自动 HTTPS / 反代）
  │
  ├─► apps/web（Next.js）
  │      ├─ RSC / SSG / ISR 渲染公开页面
  │      ├─ Server Actions / Route Handlers 处理后台写入
  │      └─ better-auth 会话校验
  │
  ├─► apps/worker（Node 进程）
  │      └─ pg-boss 消费队列任务
  │
  └─► postgres（数据、会话、任务队列同库）
        └─ 文件：本地数据卷（MVP）/ S3 兼容对象存储（可配）
```

### 边界约定

- **core 不 import Next 任何模块**：业务服务、schema、权限判断、状态机都在 `core`，可被 web、worker 及未来的 Hono 薄 API 复用。
- **鉴权在服务端强制**：页面隐藏菜单只是体验优化，每个 Server Action 与 Route Handler 必须调用 `core` 的权限校验。
- **写操作走服务层**：支付状态、会员有效期等关键字段只允许通过 `core` 中的领域服务修改，禁止在页面层直接拼 SQL。
- **任务幂等**：pg-boss 任务允许重试，所有任务处理器必须幂等。

## 后台任务清单（pg-boss 队列）

| 队列 | 触发方式 | 作用 |
| --- | --- | --- |
| `orders.expire` | 每 15 分钟 | 关闭超时未支付的会费订单 |
| `membership.expire` | 每日 | 将到期的有效会员标记为已过期 |
| `notifications.renewal` | 每日 | 到期前 30 / 7 / 1 天发送续费提醒 |
| `payments.reconcile` | 每日 03:30 | 查询线上支付状态、补偿入账并记录对账异常 |
| `activities.remind` | 每日 08:00 | 通知次日开始活动的已确认/已签到报名人 |
| `activities.finish` | 每 30 分钟 | 将已过 `end_at` 的已发布/报名截止活动自动置为 `finished` 归档 |
| `updates.check` | 每小时 :15 | 策略为「自动补丁」时检查发布源，自动为同主次版本的补丁升级登记更新请求 |

会员名册、报名名单与订单报表使用同步流式 CSV 导出，站内通知与可选 SMTP 邮件在业务事务完成后投递。所有注册到 pg-boss 的队列都绑定了真实处理器，不保留空壳占位队列。

## 渲染与缓存策略

- 公开内容页（首页、公告、活动、单页）当前统一按动态渲染（`force-dynamic`）输出（Docker 构建阶段无数据库，避免构建期预渲染失败），后续再评估静态化与按标签失效。
- 会员中心与管理后台为动态渲染，禁止被 CDN 或全页缓存缓存。
- 图片由原生 `<img>` 直接引用 `/uploads/...`；上传文件存储路径与访问鉴权在 `apps/web` 的 `/uploads/[...path]` 路由统一处理。
- 目标：低配单机下首页 TTFB < 300ms，后台列表页交互 < 1s（1 万会员数据量级）。

## 多端适配与 App 预留

- 全站响应式（Mobile-first）：公开门户与会员中心以手机浏览器（含微信内置浏览器）为主场景，后台桌面优先、核心操作移动可用；细则与验收标准见 `08_responsive_and_multidevice.md`。
- 设计 Token 与组件沉淀在 `packages/ui`，Web 与未来客户端共用同一套视觉规范。
- App 与小程序依赖前文边界约定：业务存在于 `packages/core` 与只读 `/api/v1`，不依赖 Next.js 专属通道；v0.2 已提供 Bearer 令牌保护的内容 API 和原生只读小程序起步版，后续 Taro / Expo 客户端方案见 `09_app_and_miniprogram_plan.md`。
- 推送设备令牌等模型后置占位（见 `04_data_model.md`），不在 MVP 建表。

## 安全基线

- 全站 HTTPS；Cookie 全部 HttpOnly + Secure + SameSite=Lax。
- 登录、验证码、支付回调接口限流。
- 关键表写入全部记录审计日志（操作人、动作、目标、前后差异、IP）。
- 敏感个人信息（身份证号、银行卡号等）默认不采集；确需采集时加密存储并最小化展示。
- 依赖使用 Renovate 或 Dependabot 跟踪安全更新。

## 兼容与扩展基线

- 公开契约、弃用政策、数据库迁移纪律（append-only、expand → contract、升级测试矩阵）与 CI 发布门禁统一见 `11_upgrade_compatibility_and_extensibility.md`。
- 核心代码不可修改：部署期定制仅限环境变量、后台系统设置、站点模板与组织类型预设；不提供插件 / 主题生态与 `extensions/` 扩展目录，对外集成以 `/api/v1` 与 Webhook 为限（已决策）。
- 破坏性变更只允许出现在 major 版本；`/api/v1` 字段只增不删；环境变量与扩展点弃用遵循「先替代、后弃用、再移除」。

## 演进方向（不改变 MVP 架构）

- 对外开放 API 与 Webhook 已落地：路由复用 `packages/core`，提供只读 `/api/v1` 与事件外发，同时服务小程序与第三方集成；不提供插件式扩展层。
- 主题机制：仅提供组织类型视觉预设、主题色预设与后台自定义 CSS（已决策，不做插件 / 主题包注册机制）。
- 多语言：已决策当前不做，仅提供中文界面；未来出海时再评估。
- 多站点：已决策不做，单部署 = 单机构；专委会等下设组织各自独立部署、独立机构后台。
