# Changelog

Author: Davey Wong <wgwcko@gmail.com> (https://www.guangweiblog.com)

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- First production site template for 四川省毛泽东诗词研究会, defaulted in `/setup`: pre-seeds organisation name, SEO, 通知公告 / 研究动态 / 诗词园地 categories and editable placeholder pages without inventing verified facts; launch checklist in `docs/12_sichuan_mao_poetry_template.md`
- Admin order workbench filters by keyword, status, channel and date range and exports permission-gated CSV; all roster, registration and order exports now share formula-safe CSV serialization
- Audit log viewer (`/admin/audit`) with actor/action/target/date filters and JSON diff details; admin navigation now hides modules the current role cannot access
- Configurable activity registration fields (text, textarea, telephone, email, number, select; required rules), admin proxy registration for existing accounts, serialized capacity checks to prevent overbooking, automatic waitlist promotion when a confirmed registration is cancelled, and dynamic CSV exports
- System settings now manage SEO defaults and bank-transfer receiving details; public metadata, detail titles, homepage contact cards and member payment pages read these settings while SMTP credentials remain environment-only
- Engineering gates: web Vitest coverage for admin filters, Drizzle migration metadata check, pinned GitHub Actions, dependency audit, gitleaks history scan and an esbuild transitive-dependency override removing the known moderate advisory
- Notifications & renewal reminders: new `notification` table/migration, member-center inbox with unread count and mark-all-read, in-app + optional SMTP email delivery (`nodemailer`, `SMTP_*` env) for membership approval/rejection, offline order confirmation, activity registration and 30/7/1-day renewal reminders; worker `notifications.renewal` now creates deduplicated reminders (`dedupeKey`) and emails members
- Member-only content gate: `member_only` posts now require an active membership (`status = active` with unexpired `validUntil`) and show login/join prompts otherwise; safe Markdown rendering (headings, lists, emphasis, links, quotes, code blocks, HTML escaped) for posts, single pages and activities; RSS feed at `/feed.xml` with alternate link in metadata and footer
- Member CSV batch import: upload an edited export on the members page to update existing archives matched by 会员编号 (member type/status/fields/dates/remark), with per-row validation errors and audit logging; `@qingjian/core` now ships an RFC 4180-style `parseCsv` helper with tests
- PWA manifest and icons: `/manifest.webmanifest` with standalone display, theme colours and 192/512/maskable icons, Apple touch icon and web-app metadata
- Production deployment kit: multi-stage `Dockerfile`, `docker-compose.prod.yml` (postgres + migrate + web + worker + Caddy), `deploy/Caddyfile`, `.env.production.example`, operational scripts under `deploy/scripts/` (`install.sh`, `upgrade.sh`, `backup.sh`, `restore.sh`, `init-admin.sh`) and GitHub Actions CI workflow
- Admin accounts & roles page (`/admin/admins`): create admin accounts, grant or revoke roles for any registered user, guards against removing your own role or the last `super_admin`, audit logging
- Media library (`/admin/media`): local image upload (JPG/PNG/WebP/GIF/AVIF, max 5 MB), `/uploads/...` delivery route, delete action; posts and activities now support choosing a cover image from the media library, with covers shown on public list/detail pages
- Member roster CSV export (`/admin/members/export`) honoring the current search filter, UTF-8 BOM, role-gated by `members.export`
- Portal homepage aligned with the reference academic-society portal layout: thin dark utility bar, logo block on the left with multi-row navigation on the right, centered feature headline with a two-column tagged link list, two full-width feature strips, and module bands with vertical rail labels, multi-column "title + 更多" headers and divider-separated list rows (columns follow the org type's homepage section order)
- Organisation type presets (`society` 学会 / `association` 协会 / `institute` 研究会 / `other` 其他机构): selecting a type drives portal terminology, accent colour and homepage section order, and seeds matching default categories and single pages; first-run `/setup` wizard creates the super admin, stores `org.profile` and seeds preset content; admin 系统设置 page edits the site profile and switches type without touching existing content; `ORG_TYPE` env fallback; homepage refactored into composable sections
- Public portal homepage redesigned to follow Chinese academic society conventions: utility bar, organisation header with dynamic navigation (categories, activities, about), hero banner with featured notice, 通知公告 / 学术活动 / 学会动态 sections, sidebar (学会概况 pages, 会员服务, 联系我们), dark footer with quick links and ICP placeholder; site profile configurable via `ORG_*` env or `setting` key `org.profile`; inner portal header/footer now show the organisation name instead of the software brand
- Activities module: admin activity CRUD (mode, schedule, registration window, capacity, waitlist, member-only, status), public activity list/detail pages, member registration with capacity & waitlist logic (shared core rule + tests), registration submission defaults, admin registration roster with cancel action and CSV export (UTF-8 BOM), member center "我的活动报名" section
- Dues & orders module: member renewal/dues order creation with period calculation and order numbers (`QJYYYYMMDD-XXXXXX`), order list/detail pages, bank-transfer submission (payer note), admin order workbench with offline confirmation in a transaction (payment record + order paid + member validity updated), `BANK_TRANSFER_*` env configuration
- Worker real handlers: `orders.expire` closes timed-out pending orders, `membership.expire` marks members past `valid_until` as expired; `WORKER_RUN_ONCE` env triggers queues once for testing
- Membership module: member-type admin CRUD (fee in yuan converted to fen, duration, approval flag, activation), public account register/login, member center with application status and member card, online membership application form, secretary review workbench (approve/reject with generated member numbers `QJ-YYYY-NNNN`), member records list with search and profile editing; RBAC (`members.review`, `members.edit`, `members.export`) and audit logging
- Content module (admin CRUD + public portal): categories, posts/announcements (draft/published, pinned, member-only, SEO fields), single pages; Zod validation, RBAC `content.manage` guard, audit logging, slug helpers with tests
- Public portal: homepage latest posts, `/posts`, `/posts/[slug]`, `/categories/[slug]`, `/pages/[slug]`, `sitemap.xml`, `robots.txt`
- Admin foundation: `/login` page, `/admin` dashboard with live counts, session/RBAC guards (`requireAdmin`), logout server action, and `init-admin` CLI to create the first `super_admin`
- `@qingjian/core` now re-exports common Drizzle operators (`eq`, `count`, `sql`, ...) so apps avoid duplicate `drizzle-orm` instances
- Monorepo scaffold (pnpm workspaces + Turborepo): `apps/web`, `apps/worker`, `packages/core`, `packages/config`, `packages/shared`, `packages/tokens`, `packages/ui`
- `@qingjian/core`: Drizzle PostgreSQL schema for the MVP domain (better-auth tables, RBAC, membership, dues/payments, activities, content, settings, audit) with initial migration under `packages/core/drizzle/`
- Domain services with unit tests: order state machine, membership period calculation, RBAC matrix (15 tests)
- `@qingjian/web`: Next.js App Router responsive homepage, `/healthz`, better-auth handler wired with the Drizzle adapter
- `@qingjian/worker`: pg-boss worker registering the three operational v0.1 queues with graceful shutdown
- Development setup: root `.env.example`, `docker-compose.yml` for local PostgreSQL, project-local pnpm virtual store configuration
- Project documentation suite under `docs/`: naming and brand guide, product positioning, MVP scope, architecture, data model, auth and permissions, payments and dues, deployment and ops, multi-device and responsive design, app and mini-program plan, roadmap, upgrade compatibility and extensibility
- Brand name finalized as 青简 / Qingjian (pinyin) with a single bilingual identity; brand copy and usage rules documented; bilingual README and repo meta files updated accordingly
- Hand-crafted SVG logo set under `assets/branding/`: minimal circular badge with an original geometric 方胜 (interlocked double-diamond) emblem, zh/en horizontal lockups, favicon; candidate directions under `assets/branding/candidates/`; visual guidelines in the brand guide
- Bilingual README (`README.md` / `README.zh-CN.md`)
- `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `.gitignore`, `.editorconfig`, `NOTICE` and Apache License 2.0 (`LICENSE`)

### Changed

- v0.1 explicitly scopes dues collection to bank transfer and finance reconciliation. WeChat Pay, Alipay, active reconciliation, refunds and invoicing remain documented integration points for v0.2.
- Removed three unimplemented pg-boss placeholder queues (`payments.reconcile`, `notifications.send`, `exports.generate`) so the worker only advertises handlers that actually run.
- Updated README, roadmap, MVP scope, architecture, payment design, data model and admin copy to match the implemented v0.1 state.

### Fixed

- Tracked all Drizzle migration SQL files in Git by adding an explicit exception to the repository-wide `*.sql` ignore rule that had previously excluded production migrations.
