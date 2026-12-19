# License Exceptions and Third-Party Review

Qingjian is licensed under Apache License 2.0. The project's production dependency
graph contains the following reviewed non-permissive or attribution-sensitive
components:

## LGPL-3.0-or-later: `@img/sharp-libvips-*`

- **Dependency**: `@img/sharp-libvips-*` (platform-specific libvips binary)
- **Dependency path**: `next -> sharp -> @img/sharp-libvips-*`
- **License**: LGPL-3.0-or-later
- **Why present**: Required by the optional native image pipeline used by Next.js
  and `sharp`.
- **Project modification**: None. The project does not patch, statically link,
  or relicense libvips.
- **Owner**: Davey Wong <wgwcko@gmail.com>
- **Approved**: 2026-12-19
- **Next review / expiry**: 2027-03-31
- **Compensating controls**:
  - Release artifacts and Docker images must retain the unmodified library and
    include the LGPL license text and source link.
  - Users must be able to replace or relink the shared library as required by
    LGPL-3.0-or-later.
  - `pnpm licenses:check` validates the installed platform package before the
    deterministic cross-platform inventory filters OS-specific binaries.
  - The generated release SBOM and `THIRD_PARTY_NOTICES.md` must retain this
    attribution.
  - Re-review before a `v1.0.0` release and whenever `sharp` or Next.js is
    upgraded.

## Attribution-only dependencies

- `caniuse-lite` is licensed under CC-BY-4.0 and is attributed in
  `THIRD_PARTY_NOTICES.md`.
- No GPL or AGPL dependencies are approved for production use. CI rejects
  them through `pnpm licenses:check`.

This document records engineering review and does not replace legal advice for
commercial distribution.
