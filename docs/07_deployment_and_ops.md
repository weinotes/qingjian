# 部署与运维

> 自托管 CMS 的口碑成败在运维体验：**一键部署、低配能跑、升级不丢数据、备份可恢复**。本文定义部署形态与运维约定。

## 部署目标

- 单机 Docker Compose 部署，默认配置面向 **2C4G** 服务器，2C2G 可运行基础站点。
- 全新服务器按文档从零上线 ≤ 30 分钟。
- 所有数据落在宿主机可备份目录，迁移服务器只需拷贝数据 + 重新启动。

## 服务拓扑

| 服务 | 镜像 / 构建 | 职责 | 数据卷 |
| --- | --- | --- | --- |
| `caddy` | caddy | 自动 HTTPS、反向代理、静态资源缓存头 | `caddy_data`、`caddy_config` |
| `web` | 本仓库构建 | Next.js 应用（门户 + 后台 + API 路由） | `uploads` |
| `worker` | 同镜像不同入口 | pg-boss 任务消费 | `uploads`（共享只读按需） |
| `postgres` | postgres | 业务数据、会话、pg-boss 队列 | `pgdata` |
| `backup`（定时） | 脚本 / 轻量容器 | 定时备份数据库与上传文件 | `backups` |

部署前执行数据库迁移（独立的 `migrate` 一次性容器或启动脚本），迁移失败则阻止 `web` 启动。

## 环境变量（草案）

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `DATABASE_URL` | 是 | PostgreSQL 连接串 |
| `BETTER_AUTH_SECRET` | 是 | 会话签名密钥，随机生成 |
| `BETTER_AUTH_URL` | 是 | 应用对外访问地址（HTTPS） |
| `PUBLIC_BASE_URL` | 是 | 对外基址，用于支付回调、邮件链接 |
| `APP_DOMAIN` | 是 | 站点域名，Caddy 自动申请证书使用 |
| `TZ` | 否 | 默认 `Asia/Shanghai` |
| `STORAGE_DRIVER` | 否 | `local`（默认）或 `s3`（S3 兼容对象存储） |
| `S3_*` | 否 | `STORAGE_DRIVER=s3` 时需要：`S3_BUCKET`、`S3_ACCESS_KEY_ID`、`S3_SECRET_ACCESS_KEY`，可选 `S3_REGION`、`S3_ENDPOINT`、`S3_FORCE_PATH_STYLE`、`S3_KEY_PREFIX` |
| `SEO_AI_CRAWLERS` | 否 | AI 爬虫（GPTBot/ClaudeBot/PerplexityBot 等）策略：`allow`（默认）或 `disallow` |
| `UPDATE_CHECK_URL` | 否 | 后台「系统更新」检查最新版本的发布源，默认 GitHub Releases API |
| `UPDATE_CHECK_DISABLED` | 否 | 设为 `true` 关闭更新检查（内网/离线部署推荐） |
| `UPLOAD_DIR` | 否 | 本地上传目录，默认 `/data/uploads` |
| `SMTP_*` | 否 | 邮件通道；未配置时邮件通知降级为站内通知 |
| `SMS_*` | 否 | 短信通道（可选） |
| `WECHAT_PAY_*` | 否 | 商户号、AppID、API v3 密钥、证书序列号、私钥 |
| `ALIPAY_*` | 否 | AppID、应用私钥、支付宝公钥 |
| 第三方登录 | 否 | 在后台「第三方登录」页配置并启用（加密存库），不走环境变量 |
| `BACKUP_CRON` / `BACKUP_RETENTION` | 否 | 当前备份由运维定时任务调用 `deploy/scripts/backup.sh`，保留天数用 `BACKUP_RETENTION_DAYS` 控制（默认 7 天） |

说明：敏感配置只走环境变量或密钥文件（`.env` 文件权限 600，不入代码库），数据库设置表仅保存非敏感项。

## 低配内存预算

| 服务 | 常驻内存预算 |
| --- | --- |
| `web`（Node LTS，standalone 输出） | 400～600 MB |
| `worker` | 100～200 MB |
| `postgres`（共享缓冲调优后） | 200～400 MB |
| `caddy` | 约 50 MB |
| 系统与余量 | 其余 |

合计常态占用约 1～1.5 GB，2C4G 服务器有充足余量；构建镜像与 `pnpm build` 建议在本地或 CI 完成，低配服务器只跑部署容器。

## 升级策略（升级不丢数据的铁律）

1. **迁移只向前兼容**：新增列允许为空或带默认值；删除列分两步（先停止读写，再下一版本移除）；重命名通过新增 + 迁移脚本 + 双写过渡完成。
2. **发布说明写明破坏性变更**：每条带 `⚠️ 破坏性变更` 的 changelog 条目必须附手工操作步骤。
3. **升级前自动备份**：升级脚本先执行全量备份并通过校验后才执行迁移。
4. **迁移可重放**：Drizzle 迁移记录落库，重复执行跳过已完成项；迁移容器失败即终止升级流程。
5. **升级只升版本不动数据卷**：数据卷命名带项目前缀，禁止在发布脚本中出现 `docker volume rm`、`down -v` 等操作。
6. 每个正式版本发布前执行「旧版本 → 新版本」的真实升级演练（受支持版本的升级测试矩阵），覆盖会员、订单、支付流水与上传文件；兼容与弃用规则见 `11_upgrade_compatibility_and_extensibility.md`。

## 备份与恢复

- **数据库**：每日 `pg_dump`（自定义格式）落盘，保留 7 份；可配置加密（年龄 / GPG）与通过 rclone 同步到对象存储。
- **上传文件**：每日增量同步 `uploads` 目录到备份目录或对象存储。
- **恢复**：提供 `deploy/scripts/restore.sh`，支持按时间点恢复并输出恢复报告；文档给出「新服务器 3 步恢复」流程。
- **演练**：每季度至少一次恢复演练，确认备份可用性，而非只确认备份文件存在。

## 域名、HTTPS 与备案

- Caddy 负责自动申请与续期证书；首次部署需 80 与 443 端口可被公网访问。
- 使用微信支付 / 支付宝回调时，`PUBLIC_BASE_URL` 必须是公网可访问的 HTTPS 域名。
- 服务器位于中国大陆境内需完成 ICP 备案；域名与原备案主体一致。
- 尚未有域名时可先用内网验证内容与会员模块，支付模块需在域名就绪后联调。

## 可观测性与运维脚本

- `/healthz`：检查数据库连通性与迁移版本。
- 结构化日志（JSON），输出到 stdout 由 Docker 收集；敏感字段（手机号、邮箱、凭据）在日志层脱敏。
- 任务失败、备份失败、对账差异通过邮件 / Webhook 告警。
- 运维脚本统一放 `deploy/scripts/`：`install.sh`、`upgrade.sh`、`backup.sh`、`restore.sh`、`init-admin.sh`。

## 安全基线

- 容器最小权限运行，数据库不暴露公网端口。
- `.env` 与备份文件权限受限；备份包含个人信息需明确访问人与保留期限。
- 管理员角色（`super_admin`、`secretary`、`finance`）建议强制开启 TOTP。
- 定期依赖安全更新（Renovate / Dependabot），高危漏洞按补丁版本快速发布。


## 后台更新请求与宿主机更新代理

1. 后台「系统更新」页（`/admin/updates`，仅 `settings.manage` 可见）检查新版本；有可用更新时可点击「登记一键更新请求」，写入 `update_job` 表（同一时间只允许一条待执行/执行中的请求，可在执行前取消）。
2. 宿主机安装更新代理（systemd timer 每 2 分钟运行一次）：
   ```bash
   sudo cp deploy/qingjian-updater.service deploy/qingjian-updater.timer /etc/systemd/system/
   # 按实际安装目录修改 WorkingDirectory 与 ExecStart 中的 /opt/qingjian
   sudo systemctl daemon-reload
   sudo systemctl enable --now qingjian-updater.timer
   ```
   代理由 `pnpm --filter @qingjian/core updater` 启动，原子领取一条 `pending` 请求后执行 `deploy/scripts/upgrade.sh`（备份 → 构建或拉取镜像 → 迁移 → 重启 → 健康检查），并把输出日志与成功/失败状态写回 `update_job`，后台「更新记录」可查看。
3. 手动触发一次：`pnpm --filter @qingjian/core updater`（无待执行请求时输出 `updater_idle` 并正常退出）。
4. 使用预构建镜像（发布流水线会推送 `ghcr.io/<repo>:<version>` 与 `:latest`）：在 `.env` 设置 `QINGJIAN_IMAGE=ghcr.io/<repo>:<version>` 后，`upgrade.sh` 改为 `docker compose pull` 而不是本地构建；未设置时保持源码构建。
5. 安全边界：Web 进程不挂载 Docker socket，只能登记更新请求；宿主机代理才具备执行权限，执行内容固定为升级脚本。
6. 自动更新策略：后台「系统更新」页可选择「仅手动 / 自动补丁 / 关闭自动」。选择「自动补丁」后，worker 的 `updates.check` 队列每小时检查发布源，若存在同主次版本（major.minor）的更高补丁版本，会自动登记一条更新请求（仍有活动请求时不重复登记）；升级失败自动回滚编排仍待后续版本。
