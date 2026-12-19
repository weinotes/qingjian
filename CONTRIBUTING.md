# Contributing to Qingjian

Author: Davey Wong <wgwcko@gmail.com>

Thank you for your interest in Qingjian. This guide covers the conventions we expect for issues, pull requests, and documentation changes.

## Before You Start

- Read the documentation under `docs/` before proposing behavior changes. The MVP boundary is defined in `docs/02_mvp_scope.md`; features outside it should be discussed in an issue first.
- Search existing issues to avoid duplicates.
- By participating, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).
- Report security vulnerabilities privately as described in [SECURITY.md](SECURITY.md) — never in public issues.
- For significant changes, open an issue describing the problem and proposed approach before writing code.

## Development Setup

Requirements: Node.js ≥ 24, pnpm 12, PostgreSQL 16.

```bash
pnpm install
cp .env.example .env
ln -sf ../../.env apps/web/.env
pnpm db:migrate
pnpm --filter @qingjian/web init-admin -- admin@example.com 'ChangeMe123!' '系统管理员'
pnpm dev
```

Useful commands:

- `pnpm typecheck` — type-check every workspace package
- `pnpm lint` — run the Oxlint gate
- `pnpm test` — run core and Web tests with Vitest
- `pnpm db:check` — verify Drizzle migration metadata
- `pnpm licenses:check` — enforce the production license policy and notice inventory
- `pnpm --filter @qingjian/web build` — production build of the web app
- `pnpm db:generate` — generate a Drizzle migration after changing `packages/core/src/db/schema.ts`

Database rules: edit the schema and generate a new migration — never modify a migration file that has already been committed. Keep domain logic in `packages/core` and out of Next.js page components.

## Development Conventions

- **Package manager**: pnpm only (npm and yarn are not used in this repository).
- **Language**: TypeScript with strict mode.
- **Naming**: feature modules use lowercase kebab-case (for example
  `change-password-form.tsx`); Next.js route files follow framework conventions,
  and standard root files such as `README.zh-CN.md` keep their conventional
  names.
- **Architecture**: domain logic, database schema, and authorization policies belong in `packages/core` and must not depend on Next.js APIs. All write operations on money, membership validity, and permissions go through domain services.
- **Comments and docs**: write code comments in English; keep them short and
  only where the reason is non-obvious. User-facing documentation may be
  bilingual.
- **Formatting**: run lint, type checks, tests, migration checks, and the
  license policy before submitting.

## Pull Requests

1. Keep each pull request focused on one change.
2. Describe what changed and why, and reference related issues.
3. Update `CHANGELOG.md` under `[Unreleased]` when the change is user-visible or notable.
4. Update the relevant document in `docs/` when a data model, state machine, or security rule changes — documentation and code must stay in sync.
5. All changes are reviewed against the security baseline in `docs/03_architecture.md` and `docs/05_auth_and_permissions.md`.
6. Commit messages follow Conventional Commits.
7. Every commit must include a DCO sign-off:

```text
Signed-off-by: Your Name <you@example.org>
```

Use `git commit -s` to add it. Pull requests without valid sign-offs fail the
automated DCO check.

## Reporting Bugs

Include the version, deployment method (Docker Compose or development), steps to reproduce, expected behavior, and logs with sensitive data removed.

## License

By contributing, you agree that your contributions are licensed under the Apache License 2.0.
