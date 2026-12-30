[简体中文](README.zh-CN.md) | English

[![CI](https://github.com/weinotes/qingjian/actions/workflows/ci.yml/badge.svg)](https://github.com/weinotes/qingjian/actions/workflows/ci.yml)
[![CodeQL](https://github.com/weinotes/qingjian/actions/workflows/codeql.yml/badge.svg)](https://github.com/weinotes/qingjian/actions/workflows/codeql.yml)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/weinotes/qingjian/badge)](https://securityscorecards.dev/viewer/?uri=github.com/weinotes/qingjian)
[![Release](https://img.shields.io/github/v/release/weinotes/qingjian.svg)](https://github.com/weinotes/qingjian/releases)
[![License](https://img.shields.io/github/license/weinotes/qingjian.svg)](LICENSE)

<p align="left"><img src="assets/branding/logo_horizontal_en.svg" alt="Qingjian logo" width="300"></p>

# Qingjian

Qingjian (青简, pronounced roughly "ching-jyen") is an open-source, self-hosted CMS for academic societies, associations, and research institutes — content, membership, dues, and event registration in one place.

> Status: v0.2 operations enhancements (updated 2026-12-30). The content portal, membership, dues (bank-transfer reconciliation plus WeChat Pay Native and Alipay web), event registration and check-in, call for papers, elections, Open API / Webhooks, third-party login (WeChat / QQ), TOTP two-factor, password reset, admin-configurable order expiry, S3-compatible storage, OpenAPI contract checks, an upgrade test matrix and a read-only WeChat mini program starter are implemented. The Taro mini program, the member-facing API and the mobile app are scheduled for later releases.

## Why Qingjian

Most academic societies run their daily operations on spreadsheets, chat groups, and paper forms. General-purpose CMS products stop at publishing content, while generic association SaaS is expensive and keeps your member data out of your hands.

Qingjian is built for one very specific job: **the secretariat of a membership-based academic organization**. It combines a public content portal with the four workflows a secretariat actually runs every day:

- **Content portal** — categories, announcements, articles, standalone pages, SEO-ready
- **Membership** — online applications, review, member records, renewal lifecycle
- **Dues** — member-type pricing, orders, bank-transfer reconciliation, configured WeChat Pay / Alipay, refunds, invoice tracking and renewal reminders
- **Events** — publishing, registration forms, capacity and waitlist, attendee export
- **Admin** — role-based access control, audit logs, notifications, system settings

## Design Principles

- **Open source and self-hosted** — your data stays with your organization.
- **Low-ops first** — one Docker Compose command, tuned for a 2C4G server.
- **Responsive and mobile-first** — every core workflow works in mobile browsers, including WeChat's built-in browser; the same web app adapts to tablets and desktops and exposes a read-only API for future clients.
- **Upgrades never lose data** — forward-compatible migrations, automatic pre-upgrade backups.
- **Fits the local context** — no mandatory third-party cloud services; works with ICP filing, Chinese payment channels, and offline bank-transfer workflows.

## Tech Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js (App Router) |
| Language | TypeScript (strict) |
| Database | PostgreSQL |
| ORM / Migrations | Drizzle ORM + drizzle-kit |
| Auth | better-auth (self-hosted) |
| Background jobs | pg-boss |
| Validation | Zod |
| Monorepo | pnpm + Turborepo |
| Deployment | Docker Compose + Caddy |

## Documentation

| Document | Description |
| --- | --- |
| [00 Naming and Brand Guide](docs/00_naming_and_brand.md) | Chinese and English names, usage rules, taglines, boilerplate copy |
| [01 Product Positioning](docs/01_product_positioning.md) | Target users, problem statement, differentiation, non-goals |
| [02 MVP Scope](docs/02_mvp_scope.md) | Feature list with priorities, user journeys, definition of done |
| [03 Architecture](docs/03_architecture.md) | Tech stack, repository layout, key decisions, security baseline |
| [04 Data Model](docs/04_data_model.md) | Core entities, fields, constraints and state machines |
| [05 Auth and Permissions](docs/05_auth_and_permissions.md) | Login methods, RBAC matrix, session security |
| [06 Payments and Dues](docs/06_payments_and_dues.md) | Channels, order state machine, validity rules, reconciliation |
| [07 Deployment and Ops](docs/07_deployment_and_ops.md) | Docker Compose topology, memory budget, upgrade and backup strategy |
| [08 Multi-device and Responsive Design](docs/08_responsive_and_multidevice.md) | Mobile-first responsive web, WeChat browser support, multi-device behavior |
| [09 App and Mini-program Plan](docs/09_app_and_miniprogram_plan.md) | Reserved client architecture: Expo (React Native) app, Taro mini-program, shared API contract |
| [10 Roadmap](docs/10_roadmap.md) | Version milestones and assumptions to validate |
| [11 Upgrade, Compatibility and Extensibility](docs/11_upgrade_compatibility_and_extensibility.md) | Compatibility contract, deprecation policy, migration discipline, extension boundaries, release gates |
| [12 Sichuan Mao Poetry Research Association Template](docs/12_sichuan_mao_poetry_template.md) | First production template, default sections/pages and pre-launch confirmation checklist |
| [13 Security, Compliance & Privacy Guide](docs/13_security_and_privacy.md) | Accounts & secrets, personal information protection, backup/DR, compliance self-check and launch security checklist |
| [Governance](GOVERNANCE.md) | Maintainer roles, decisions, DCO contributions, releases and security process |
| [Support](SUPPORT.md) | Supported versions, community support channels and response targets |
| [Third-Party Notices](THIRD_PARTY_NOTICES.md) | Production dependency licenses and required attribution |

> The design documents under `docs/` are currently written in Simplified Chinese, as the primary audience is Chinese academic societies.

## Getting Started (Development)

Requirements: Node.js ≥ 24, pnpm 12, PostgreSQL 16 (or start a local database with `docker compose up -d postgres`).

```bash
pnpm install
cp .env.example .env              # set BETTER_AUTH_SECRET
ln -sf ../../.env apps/web/.env   # let Next.js read the root .env (copy the file if symlinks are unavailable)
pnpm db:migrate                   # apply database migrations
pnpm dev                          # start web (port 3000) and worker together
```

- First-run setup: open <http://localhost:3000/setup>. The wizard defaults to the Sichuan Mao Poetry Research Association template, while generic society / association / institute / other presets remain available; it seeds terminology, homepage order, categories and editable placeholder pages
- CLI alternative for creating an admin: `pnpm --filter @qingjian/web init-admin -- admin@example.com 'ChangeMe123!' '系统管理员'` (does not seed categories or pages)
- Idempotent demo dataset for evaluation: `pnpm --filter @qingjian/web seed-demo`
- Demo administrator created/reset by `seed-demo`: username `admin`, password `admin888` (local/test environments only; production is refused unless explicitly overridden)
- Portal homepage: <http://localhost:3000>; health check: `GET /healthz`
- Admin console: <http://localhost:3000/login> (edit the site profile or switch organisation type under 系统设置)
- Web only: `pnpm --filter @qingjian/web dev`
- Worker only: `pnpm --filter @qingjian/worker dev`
- Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm db:check`, `pnpm db:upgrade-smoke`, `pnpm licenses:check`, `pnpm security:audit`, `pnpm --filter @qingjian/web build`
- End-to-end tests (Playwright, run after the web build): `pnpm test:e2e` (uses system Chrome locally via `PLAYWRIGHT_CHANNEL=chrome`; installs bundled Chromium in CI)

## Production deployment (Docker Compose)

```bash
cp .env.production.example .env   # set POSTGRES_PASSWORD, APP_DOMAIN, BETTER_AUTH_SECRET
bash deploy/scripts/install.sh    # build image, run migrations, start postgres / web / worker / caddy
# after the first start, open https://<APP_DOMAIN>/setup to finish setup
```

- Upgrade: `bash deploy/scripts/upgrade.sh` (backup first, then build, migrate and restart)
- Backup: `bash deploy/scripts/backup.sh` (database + uploads, 7-day retention by default)
- Restore: `bash deploy/scripts/restore.sh backups/db-<stamp>.dump [backups/uploads-<stamp>.tar.gz]`
- CLI admin creation: `bash deploy/scripts/init-admin.sh admin@example.org 'ChangeMe123!' '系统管理员'`

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) before opening an issue or pull request.

## License

Licensed under the [Apache License 2.0](LICENSE).

Project attribution is recorded in [NOTICE](NOTICE) and [AUTHORS](AUTHORS).
Third-party licenses and reviewed exceptions are documented in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md),
[THIRD_PARTY_LICENSES.json](THIRD_PARTY_LICENSES.json), and
[LICENSE_EXCEPTIONS.md](LICENSE_EXCEPTIONS.md). The checked-in dependency
snapshot is available in [SBOM.cdx.json](SBOM.cdx.json).

---

Davey Wong <wgwcko@gmail.com> · https://www.guangweiblog.com
