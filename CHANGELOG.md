# Changelog

Author: Davey Wong <wgwcko@gmail.com> (https://www.guangweiblog.com)

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Username login through the official better-auth username plugin, while keeping email/password login compatible; the idempotent `seed-demo` script now creates or resets the super-admin demo credentials to `admin` / `admin888` in non-production environments
- Open-source legal baseline: canonical maintainer record in `AUTHORS`, Apache-2.0 and author metadata in every workspace `package.json`, SPDX/copyright headers across source and configuration files, a deterministic third-party inventory in `THIRD_PARTY_LICENSES.json`, and a CycloneDX 1.5 snapshot in `SBOM.cdx.json`
- License compliance policy (`pnpm licenses:check`) covering all production packages plus `THIRD_PARTY_NOTICES.md` and `LICENSE_EXCEPTIONS.md`; documents LGPL-3.0-or-later libvips obligations and CC-BY-4.0 attribution for caniuse-lite while rejecting GPL/AGPL/unknown licenses and producing a platform-stable inventory
- Community governance files: `SUPPORT.md`, `GOVERNANCE.md`, `CODEOWNERS`, issue forms, pull request template, Dependabot, `.gitattributes`, local pre-commit hooks and DCO verification
- GitHub supply-chain workflows: CodeQL, Dependency Review, OpenSSF Scorecard and a signed-tag release pipeline producing source archives, CycloneDX SBOM, SHA256SUMS, provenance attestations and Sigstore signatures
- README badges and documentation links for CI, CodeQL, Scorecard, releases, license, governance, support and third-party notices
- Admin console left-right layout: sticky grouped sidebar navigation on desktop (概览 / 内容 / 会员 / 财务 / 活动与治理 / 系统, permission filtered) and a slide-over drawer with a hamburger toggle on narrow screens; active state rules unchanged
- Admin 支付设置 page (`/admin/payments`, `settings.manage`): configure and enable/disable WeChat Pay V3 and Alipay in the console; secrets are sealed with AES-256-GCM derived from `BETTER_AUTH_SECRET`, never echoed back or written to audit logs; saved database settings take precedence over `WECHAT_PAY_*` / `ALIPAY_*` environment variables and can be cleared to fall back to env (web callback routes, member payment actions and worker reconciliation all read the effective config)
- Signed member card verification: the member card QR now encodes a signed `/verify` link; staff scanning it see live membership status (valid / expired / suspended / resigned) without contact details; forged or tampered links are rejected
- Check-in QR tokens now carry a 7-day expiry (`exp.hmac`), and `seed-demo` refuses to create or reset the weak demo administrator unless running locally (`APP_DOMAIN` localhost) or `QINGJIAN_ALLOW_DEMO_ACCOUNT=true`
- Audit log now records the request IP (`x-forwarded-for` / `x-real-ip`); sitemap includes activities, calls for papers, elections and the public member directory when enabled; route-guard tests fail CI if an admin page/route, `/api/v1` route or server action loses its authorization check

### Changed

- Adopted Contributor Covenant 2.1, aligned the security acknowledgment target to 24 hours, standardized code comments to English, and documented DCO sign-off requirements for future contributions
- Disabled Dependabot automatic version and security update PR branches to keep the public repository main-only; vulnerability alerts remain enabled
- Corrected README, payment documentation and architecture documentation to match the implemented v0.2 payment and worker features
- Recorded the product decisions to skip plugin / theme ecosystems, multi-language and multi-site in `docs/01`, `docs/02`, `docs/03`, `docs/10` and `docs/11`: new features ship in official releases for users to upgrade into, the UI stays Chinese-only for now, and a single deployment serves a single organisation with committees deploying their own independent backends

### Fixed

- Removed static key-shaped fixtures from payment tests so history-wide gitleaks scanning passes without suppressing the rule
- Tracked the `/uploads/[...path]` route after narrowing the overly broad `uploads/` ignore rule, and enforced owner/role authorization plus `private, no-store` caching for member attachments, paper files, payment proofs and member-only covers
- Online payment settlement now reuses the order's pending channel entry instead of creating a second payment row; refunds and invoices use atomic order claims and one-record unique constraints
- Election vote replacement is serialized per election and user with a transaction lock and revalidates eligibility inside the transaction
- Worker reconciliation now claims the order atomically and emits the `order.paid` Webhook; JSON backups cover every business table and have a static coverage test
- Webhook endpoints reject loopback/private/link-local targets at creation and dispatch, block redirects, encrypt signing secrets at rest, stop exposing secrets in URLs, and deliver to endpoints in parallel
- QR check-in is confirmed through a POST action, restricted to a documented time window and uses an absolute URL; login honors safe internal `next` paths; demo hostname detection handles IPv6 loopback
- Production license inventory filters platform-specific optional packages using lockfile `os`/`cpu`/`libc` metadata and deterministic ordering for Linux/macOS/Windows consistency while still validating every installed package before filtering
- Online payment settlement (`settleOnlinePayment`) now claims the order with an atomic conditional update inside the transaction, so racing callbacks or reconciliation recovery apply payment, membership extension, audit, notification and webhook only once (covered by a database-backed concurrency test)
- Refund registration is restricted to the full paid amount (the admin form no longer accepts arbitrary amounts), marks order and payment refunded consistently, notifies the member with an in-app `system` notification and states that membership validity is not rolled back automatically
- Offline payment confirmation, online payment settlement and refund rules are documented alongside the aligned 后置 scope list in `docs/02_mvp_scope.md`

## [0.2.0] - 2026-12-19

> v0.2 operations enhancements, with some v0.3 capabilities pulled forward: elections, donations registry, outbound webhooks, public member directory and the native read-only WeChat mini program starter. The upgrade test matrix, OpenAPI contract diff, deprecation warnings, Taro mini program and mobile app remain on the roadmap.


### Added

- Full UI redesign in the style of Chinese academic societies / associations / research societies: new design tokens (ink `#1C1F23`, paper `#F6F1E6` with subtle texture, palace-wall red `#9E2A2B` primary, light gold accent `#B08A4A`), smaller card radii, serif headings with red bar / red diamond ornaments; portal header rebuilt as dark utility bar + masthead + palace-red nav with active state and search; multi-column dark footer; homepage rebuilt (dark red-glow hero with logo ring, pinned notice strip, 通知公告 date-tile list, 学术活动, 会员服务 quick grid, per-category sections, 组织概况 pills, membership CTA band); member center and admin layouts rebuilt with matching dark top bars, red tab navigation and consistent tables/cards; login/register cards get the red top rule; brand mark recoloured to a palace-red seal with paper + light-gold diamonds (BrandMark, favicon, logo SVGs and regenerated PWA icons); dashboard scope copy refreshed; org-type accents now use a red family (宫墙红 / 绛紫红 / 朱砂深红); documentation brand palette updated

- Account password change: any signed-in user (member or admin) can change their password at `/account/password` (current password verification, minimum 8 chars, confirmation check); success revokes all sessions, signs the user out and redirects to `/login?password_changed=1` with a notice; linked from the admin header (修改密码) and the member center; audited as `account.password_change`
- Audit log CSV export: `/admin/audit/export` (audit.view) honours the same keyword/action/target/date filters as the audit page, exports up to 10000 rows with formula-safe CSV, and the audit page gains an 导出 CSV button

- WeChat mini program starter (native, zero-build, `apps/miniprogram`): read-only pages for home (site profile, latest posts, upcoming activities, papers entry), post list and detail (rich-text), activity list, call-for-papers list and detail, all backed by the `/api/v1` Open API with a Bearer token configured in `apps/miniprogram/config.js`; includes `project.config.json`, `sitemap.json`, shared styles and a README covering domain whitelisting and token safety notes
- Open API: `GET /api/v1/papers/[slug]` returning a published call's summary and rendered HTML (draft → 404); listed on the admin 开放 API page
- `docs/09_app_and_miniprogram_plan.md` records the delivered native starter and what remains for Taro/Expo

- Activity start reminders (`activities.remind`, daily 08:00): sends a deduplicated in-app notification plus optional SMTP email to confirmed/attended registrants of published activities starting the next day (Asia/Shanghai), respecting the `activity.registration` notification template
- Reconciliation record export: `/admin/reconcile/export` (orders.view) downloads a CSV of the last 100 reconcile runs with counts, anomaly details and notes; linked from the 支付对账 page
- PWA install prompt: a dismissible "安装到主屏幕" banner driven by `beforeinstallprompt` (remembers dismissal in localStorage)
- Operations & compliance documentation: `docs/13_security_and_privacy.md` covering accounts/secrets, personal information protection, backup/DR, payment compliance notes, an 等保二级 self-check table and a pre-launch security checklist (linked from both READMEs)

- Chinese-only interface decision: public portal and admin ship in Chinese for domestic users; no locale switcher or translated UI
- Theme settings: three colour presets (宣纸墨绿 default / 赭石暖纸 / 素白墨黑) plus an optional custom CSS box (max 5000 chars, closing `</style>` neutralised) in 系统设置; the root layout applies the preset's paper/ink CSS variables alongside the organisation-type accent and injects the custom CSS; core `getThemePreset` / `normalizeCustomCss` helpers with unit tests
- Portal site search: `/search?q=` searches published public posts, published pages, published activities and public calls for papers (grouped results with snippets, empty-state guidance); inner pages get a compact search form in the portal header (a 搜索 link on mobile), the homepage utility bar links to 站内搜索

- Payment reconciliation (`payments.reconcile`, daily 03:30): queries the WeChat Pay / Alipay channel for online payments still `created` within the last 7 days — WeChat `GET /v3/pay/transactions/out-trade-no/{no}` and Alipay `alipay.trade.query` with RSA2 verification of the raw response node; channel SUCCESS with matching amount auto-settles the order (payment paid, order paid, membership extended, audit + notification), closed/not-found closes the local pending payment, amount mismatches and query failures are recorded as anomalies; every run is stored in the new `payment_reconcile_run` table (migration 0011) and shown on the new admin page `/admin/reconcile` (orders.view) together with pending online payments; core query helpers and a reconcile decision function with unit tests
- Admin navigation entry 支付对账 under finance/orders

- Notification template management: new `notification_template` table (migration 0010) and admin `/admin/notifications` (`notifications.send`) to override the title/body of each notification type using `{title}` / `{body}` placeholders (empty = built-in wording); overrides apply to in-app notifications and their email mirror in `notifyUser` and to the renewal-reminder worker; core `applyNotificationTemplate` helper with length clamping and unit tests
- Outbound Webhooks: `webhook_endpoint` and `webhook_delivery` tables (migration 0010), admin `/admin/webhooks` (`settings.manage`) to add endpoints (URL, optional secret, subscribed events), toggle, delete, send a ping test and inspect recent deliveries; deliveries POST JSON with `X-Qingjian-Event` and `X-Qingjian-Signature: sha256=HMAC-SHA256(secret, body)`; events emitted on member.approved / member.rejected, order.paid (manual confirmation and online payment settlement), activity.registration (public and proxy) and paper.reviewed; core signing helper with tests; failures are logged and never break the business action

- Elections & online voting (换届选举): `election` / `election_candidate` / `election_vote` tables (migration 0009) with pure helpers (`isElectionVotingOpen`, `validateBallotSelection`, `isEligibleVoter`) and unit tests; admin `/admin/elections` creates elections (window, max choices, draft/voting/closed, publish-results flag), manages candidates and sees live tally bars; active members with unexpired validity vote on `/elections/[slug]` (multi-choice with `maxChoices` cap, re-submission replaces the previous ballot while voting is open), ineligible or anonymous visitors are guided to login/renew/join; results are shown publicly only after the election is closed and results are published; audit logging for election and candidate changes and for each ballot (choice count only); header navigation adds 换届选举
- Audit labels for election actions

- Branches / professional committees: new `branch` table plus nullable `member.branch_id` (migration 0008); admin page `/admin/branches` to create, edit, sort, deactivate and delete branches with member counts; member archive edit can assign a branch; members list filters by branch and shows the branch name; member CSV export gains a 所属分支机构 column
- Read-only Open API `/api/v1` gated by a Bearer token: `/api/v1/meta`, `/api/v1/posts` (published + public only), `/api/v1/posts/[slug]` (Markdown and rendered HTML), `/api/v1/activities`, `/api/v1/papers`; admin `/admin/api` issues, rotates and revokes the token (SHA-256 hash stored in settings, plaintext shown once), with unit tests for token hashing/comparison and runtime verification that member-only posts stay hidden
- Audit labels for branch and API token actions

- Online payments (v0.2 pulled forward): WeChat Pay V3 Native QR (`WECHAT_PAY_*` incl. platform certificate PEM for callback verification) and Alipay desktop web payment (`ALIPAY_*`, RSA2); orders page shows both channels only when configured, renders the WeChat `code_url` as a QR with refresh, and redirects to Alipay's gateway; signed callback routes `/api/payments/callback/wechat` (signature verify + AES-256-GCM resource decrypt) and `/api/payments/callback/alipay` (RSA2 notify verify) idempotently settle the order, record the payment, extend membership validity and notify the payer; signing/verification helpers in `@qingjian/core` with unit tests, and callback routes verified end-to-end against a real order with generated test keys
- Order audit labels for online payments; `.env.example` documents `WECHAT_PAY_PLATFORM_CERT`, `WECHAT_PAY_NOTIFY_URL`, `ALIPAY_GATEWAY_URL`

- Call for papers & submissions (征文评审): admin `/admin/papers` manages calls (title, slug, summary, Markdown guidelines, open/close window, draft/open/closed status); members submit a paper (title, content, optional image/PDF attachment) on `/papers/[slug]` during the window, one per call, re-submit when revision is requested; admin review workbench records recommendation (accept / revise / reject) plus comment, keeps review history, updates submission status and notifies the author; member center lists 我的投稿 with status and feedback; `call_for_papers` / `paper_submission` / `paper_review` tables in migration 0006
- Activity self check-in by QR code: the admin roster page renders a signed check-in QR/link (`/checkin?activity=…&token=…`, HMAC with `BETTER_AUTH_SECRET`); logged-in attendees with a confirmed registration are marked attended, waitlisted or unregistered accounts are refused, and re-scans are idempotent
- Activity registration fees: activities accept a 报名费（元）; confirmed public/proxy registrations and waitlist promotions create a pending `event` order linked to the activity (`fee_order.activity_id`, `member_type_id` now nullable in migration 0005), redirect the member to the order payment page, and confirming payment never touches membership validity
- Member supporting materials: applicants may attach one image/PDF when submitting an application; members can upload and delete up to 5 materials (image/PDF ≤ 5 MB) on `/member/profile`; admins see materials on the application review and member edit pages; new `member_attachment` table in migration 0004
- Public member directory (`/members`, off by default): toggle in 系统设置; shows only active, unexpired members' name, organisation, title and tier without contact details; footer shows the link only when enabled
- Donations & sponsorships registry (`/admin/donations`, finance): record donor, amount, purpose, method and received date with running total, delete with audit logging; `donation` table in migration 0007
- Member CSV import template download (`/admin/members/import-template`) with a removable example row

- Admin data backup (`/admin/backup`, `settings.manage`): table counts plus a full business-data JSON download (settings, content, members, orders, payments, refunds, invoices, activities, notifications, users without credentials, roles, recent audit logs) with audit logging; `/admin/backup/export` sets `Cache-Control: no-store`
- Pluggable SMS adapter (`@qingjian/core`): disabled by default, enabled via `SMS_PROVIDER=http` + `SMS_HTTP_ENDPOINT` + `SMS_HTTP_TOKEN` (+ optional `SMS_SIGN_NAME`); the renewal-reminder worker now also sends an SMS when a member has a phone and SMS is configured
- PWA offline shell: `public/sw.js` service worker precaches `/offline` and the brand icons, falls back to the offline page for failed navigations, never caches authenticated pages or non-GET requests, and registers from the root layout; covered by sandboxed service-worker tests
- Digital member card (`/member/card`): card face with organisation name, member number, name, tier, validity and status plus a server-rendered QR code (member number, name, expiry) and a print/PDF button; linked from the member center

- Finance P1 workflow on `/admin/orders`: refund registration (`payments.refund`) records amount, reason, channel note and optional proof image, then marks the order and paid payment as refunded in one transaction; invoice registration (`invoices.manage`, granted to finance + super_admin) captures title, tax number, status and invoice number; a permission-gated `导出开票清单` CSV covers all invoice records
- Activity check-in on the admin roster: confirmed registrations can be checked in (`attended` + timestamp) or reverted, the roster shows check-in time, and the CSV export adds a 签到时间 column with localized status labels
- Member self-service profile editing at `/member/profile` (name, work unit, title, research field, phone, email) with audit logging and an entry link from the member center
- New RBAC capability `invoices.manage` (super_admin + finance)

- 四川省毛泽东诗词研究会 template now seeds placeholder membership tiers (个人会员 / 团体会员 / 荣誉会员) with `docs/12` launch checklist guidance, inserted **closed** (`is_active = false`) so unverified fee standards never reach the public apply form; an `apply-template` script (`pnpm --filter @qingjian/web apply-template -- sichuan-mao-poetry [--profile]`) backfills template categories, pages, tiers and SEO onto an already-installed site idempotently, and `/setup` seeds the same tiers
- Portal, member-center and admin copy that previously hardcoded 学会 now follows the active organisation type term (学会 / 协会 / 研究会 / 机构) via `getOrgTerm()`

- Configurable membership application forms: each member type now stores its own field list (text, textarea, telephone, email, number, select with options and required rules) in `member_type.form_schema`; the public 入会申请 form, the server-side validation and the 入会审核 workbench all render and validate those fields, with custom answers preserved on the application record
- Legacy roster migration: the member CSV import creates archives for rows without a member number (auto-generating `QJ-YYYY-NNNN` numbers, linking an existing account when the email matches an unlinked user), updates rows matched by 会员编号, and reports duplicate phone/email rows plus per-row validation errors; `member.user_id` is now nullable so imported members can exist before they register, and the roster shows a 未绑定账号 badge with an optional email-binding field on the archive edit page
- Bank transfer payment vouchers: members can attach a transfer screenshot (JPG/PNG/WebP/GIF/AVIF up to 5 MB) on the order page, stored through the media library and linked via `payment.proof_media_id`, viewable from both the member order page and the finance workbench
- `seed-demo` script (`pnpm --filter @qingjian/web seed-demo`) that idempotently creates demo member types, categories, public and member-only posts and a registration-open activity for evaluation installs
- `@qingjian/core/domain` subpath export holding the pure domain layer, so client components can import shared field definitions without pulling the postgres driver or nodemailer into the browser bundle; a web Vitest guard now fails if a `"use client"` file imports runtime values from the core root barrel
- Audit log pagination (50 rows per page) that keeps the active actor/action/target/date filters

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

- v0.2 extends the v0.1 bank-transfer baseline with configured WeChat Pay / Alipay channels, signed callbacks, active reconciliation, refunds and invoice tracking.
- Registered pg-boss queues now cover order expiry, membership expiry, renewal reminders, payment reconciliation and activity reminders; every registered queue has a real handler.
- README, roadmap, MVP scope, architecture, payment design, data model and admin copy were updated to match the implemented v0.2 state.

### Fixed

- Tracked all Drizzle migration SQL files in Git by adding an explicit exception to the repository-wide `*.sql` ignore rule that had previously excluded production migrations.
- Field keys are no longer force-lowercased, so camelCase archive keys such as `researchField` survive the membership/activity form round trip instead of silently dropping the value.
- Generated member numbers (`QJ-YYYY-NNNN`) now derive from the highest number already issued for the year rather than the member row count, which could collide after imports or resignations.
- Order and payment copy follows the organisation type preset instead of hardcoding 研究会/学会 wording.
- Offline payment confirmation is extracted into `confirmOfflinePayment` and claims the order with an atomic conditional update, so concurrent or repeated confirmations apply payment, audit, notification and webhook only once; covered by a database-backed concurrency/idempotency test (`offline.test.ts`, skipped without `DATABASE_URL`).
- Activity start reminder day selection moved to `selectActivitiesStartingOn` / `formatShanghaiDay` in `@qingjian/core` with unit tests across the Asia/Shanghai day boundary.
- Repo-wide oxlint gate (`pnpm lint`, wired into CI) with zero warnings.
- Mini program starter, PWA manifest, app icon and design tokens now use the palace-red / ink / paper brand palette.
- Custom CSS strips `@import` rules in addition to neutralising `</style>`; site search escapes `%`/`_` wildcards; the footer activity link follows the organisation type term.
