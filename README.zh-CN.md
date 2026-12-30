中文 | [English](README.md)

[![CI](https://github.com/weinotes/qingjian/actions/workflows/ci.yml/badge.svg)](https://github.com/weinotes/qingjian/actions/workflows/ci.yml)
[![CodeQL](https://github.com/weinotes/qingjian/actions/workflows/codeql.yml/badge.svg)](https://github.com/weinotes/qingjian/actions/workflows/codeql.yml)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/weinotes/qingjian/badge)](https://securityscorecards.dev/viewer/?uri=github.com/weinotes/qingjian)
[![Release](https://img.shields.io/github/v/release/weinotes/qingjian.svg)](https://github.com/weinotes/qingjian/releases)
[![License](https://img.shields.io/github/license/weinotes/qingjian.svg)](LICENSE)

<p align="left"><img src="assets/branding/logo_horizontal_zh.svg" alt="青简 Qingjian" width="260"></p>

# 青简 · Qingjian

青简（Qingjian）是面向学会、协会、研究会等学术团体的开源 CMS：内容门户、会员管理、会费与活动报名，一体自托管。

> 状态：v0.2 运营增强（2026-12-30 更新）。内容门户、会员、会费（对公核销、微信 Native 扫码与支付宝网页支付）、活动报名与签到、征文评审、换届选举、开放 API / Webhook、微信与 QQ 第三方登录、TOTP 两步验证、密码找回、订单超时后台可配、S3 兼容存储、OpenAPI 契约校验、升级测试矩阵与原生只读微信小程序起步版已实现；Taro 小程序、会员侧开放 API 与移动 App 安排在后续版本。

## 为什么需要青简

学术团体的日常运转往往依赖 Excel、微信群和纸质表格。通用 CMS 只能发文章，做不了会员和会费；面向社团的商用 SaaS 价格高，还把会员数据留在别人手里。

青简只为一件具体的事而生：**服务会员制学术组织的秘书处**。它把公开内容门户与秘书处每天真正在做的四件事装进一个系统：

- **内容门户**——栏目、公告、文章、单页，对搜索引擎友好
- **会员管理**——在线入会申请、审核、会员档案、有效期生命周期
- **会费**——会员类型定价、订单、对公转账核销、按配置启用的微信/支付宝、退款登记、开票跟踪与续费提醒
- **活动报名**——活动发布、报名表单、名额与候补、名单导出
- **管理后台**——角色权限控制、审计日志、通知、系统设置

## 设计原则

- **开源免费、数据自持**——数据始终在组织自己手里。
- **低运维优先**——一条 Docker Compose 命令部署，默认配置面向 2C4G 低配服务器。
- **响应式多端适配**——一套代码适配手机浏览器、平板与桌面，微信内置浏览器专项兼容；手机端即完整功能入口，不依赖 App，并提供面向未来客户端的只读 API。
- **升级不丢数据**——向前兼容的迁移策略，升级前自动备份。
- **贴合国内环境**——不强制依赖第三方云服务，适配备案、国内支付渠道与对公转账核销流程。

## 技术栈

| 层面 | 选型 |
| --- | --- |
| 全栈框架 | Next.js（App Router） |
| 语言 | TypeScript（strict） |
| 数据库 | PostgreSQL |
| ORM / 迁移 | Drizzle ORM + drizzle-kit |
| 认证 | better-auth（自托管） |
| 后台任务 | pg-boss |
| 校验 | Zod |
| Monorepo | pnpm + Turborepo |
| 部署 | Docker Compose + Caddy |

## 项目文档

| 文档 | 内容 |
| --- | --- |
| [00 命名与品牌文案](docs/00_naming_and_brand.md) | 中文名、英文名、使用规范、定位语与各场景简介 |
| [01 产品定位](docs/01_product_positioning.md) | 目标用户、要解决的问题、差异化、非目标 |
| [02 MVP 功能范围](docs/02_mvp_scope.md) | 功能清单与优先级、核心用户旅程、完成定义 |
| [03 技术架构](docs/03_architecture.md) | 技术栈、仓库结构、关键决策、安全基线 |
| [04 数据模型](docs/04_data_model.md) | 核心实体、字段、约束与状态机 |
| [05 认证与权限](docs/05_auth_and_permissions.md) | 登录方式、RBAC 权限矩阵、会话安全 |
| [06 会费与在线支付](docs/06_payments_and_dues.md) | 收款渠道、订单状态机、有效期规则、对账 |
| [07 部署与运维](docs/07_deployment_and_ops.md) | 服务拓扑、内存预算、升级与备份策略 |
| [08 多端适配与响应式设计](docs/08_responsive_and_multidevice.md) | 手机浏览器优先、微信内置浏览器兼容、平板与桌面 |
| [09 App 与小程序技术方案（预留）](docs/09_app_and_miniprogram_plan.md) | Expo App、Taro 小程序、API 契约与共享包预留 |
| [10 路线图](docs/10_roadmap.md) | 版本里程碑与待验证假设 |
| [11 升级兼容与扩展边界规范](docs/11_upgrade_compatibility_and_extensibility.md) | 兼容承诺、弃用政策、迁移纪律、扩展边界、发布门禁 |
| [12 四川省毛泽东诗词研究会站点模板](docs/12_sichuan_mao_poetry_template.md) | 首个真实落地模板、默认栏目与单页、上线前确认清单 |
| [13 安全合规与隐私指引](docs/13_security_and_privacy.md) | 账号与密钥、个人信息保护、备份容灾、等保二级自查与上线安全清单 |
| [治理规范](GOVERNANCE.md) | 维护者职责、决策机制、DCO 贡献、发布与安全流程 |
| [支持说明](SUPPORT.md) | 支持版本、社区支持渠道与响应目标 |
| [第三方声明](THIRD_PARTY_NOTICES.md) | 生产依赖许可证与必须保留的署名 |

## 快速开始（开发环境）

环境要求：Node.js ≥ 24、pnpm 12、PostgreSQL 16（可用仓库自带的 `docker compose up -d postgres` 启动本地库）。

```bash
pnpm install
cp .env.example .env            # 修改 BETTER_AUTH_SECRET
ln -sf ../../.env apps/web/.env # 让 Next.js 读取根目录 .env（不便建软链可复制该文件）
pnpm db:migrate                 # 应用数据库迁移
pnpm dev                        # 同时启动 web（3000）与 worker
```

- 首次安装：访问 <http://localhost:3000/setup>。安装向导默认预选“四川省毛泽东诗词研究会”模板，也可以改用学会 / 协会 / 研究会通用预设；填写站点信息并创建管理员后，系统会生成对应的前台术语、首页区块顺序、默认栏目与待完善单页
- 也可用命令行创建管理员：`pnpm --filter @qingjian/web init-admin -- admin@example.com 'ChangeMe123!' '系统管理员'`（不会预置栏目与单页）
- 需要试用完整功能时可灌入演示数据（幂等，可重复执行）：`pnpm --filter @qingjian/web seed-demo`
- `seed-demo` 创建/重置的测试管理员：用户名 `admin`，密码 `admin888`（仅用于本地或测试环境；生产环境默认拒绝创建）
- 门户首页：<http://localhost:3000>，健康检查 `GET /healthz`
- 管理后台：<http://localhost:3000/login>（管理员登录后可在「系统设置」中修改站点信息或切换组织类型）
- 仅启动 Web：`pnpm --filter @qingjian/web dev`
- 仅启动 Worker：`pnpm --filter @qingjian/worker dev`
- 本地校验：`pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm db:check`、`pnpm licenses:check`、`pnpm security:audit`、`pnpm --filter @qingjian/web build`

## 生产部署（Docker Compose）

```bash
cp .env.production.example .env   # 填写 POSTGRES_PASSWORD、APP_DOMAIN、BETTER_AUTH_SECRET
bash deploy/scripts/install.sh    # 构建镜像、执行迁移并启动 postgres / web / worker / caddy
# 首次上线后访问 https://<APP_DOMAIN>/setup 完成站点初始化
```

- 升级：`bash deploy/scripts/upgrade.sh`（升级前自动备份，再构建、迁移、重启）
- 备份：`bash deploy/scripts/backup.sh`（数据库 + 上传文件，默认保留 7 天）
- 恢复：`bash deploy/scripts/restore.sh backups/db-<时间>.dump [backups/uploads-<时间>.tar.gz]`
- 命令行创建管理员：`bash deploy/scripts/init-admin.sh admin@example.org 'ChangeMe123!' '系统管理员'`

## 参与贡献

欢迎参与贡献，提交 Issue 或 Pull Request 前请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 许可证

基于 [Apache License 2.0](LICENSE) 开源。

项目版权与作者信息见 [NOTICE](NOTICE) 和 [AUTHORS](AUTHORS)。第三方许可证和
已审查例外见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)、
[THIRD_PARTY_LICENSES.json](THIRD_PARTY_LICENSES.json) 和
[LICENSE_EXCEPTIONS.md](LICENSE_EXCEPTIONS.md)。仓库内的依赖快照见
[SBOM.cdx.json](SBOM.cdx.json)。

---

Davey Wong <wgwcko@gmail.com> · https://www.guangweiblog.com
