# Third-Party Notices

Qingjian is distributed under the Apache License 2.0. It includes third-party
open-source packages whose licenses remain with their respective authors.

The complete machine-readable production dependency inventory is stored in
[`THIRD_PARTY_LICENSES.json`](THIRD_PARTY_LICENSES.json), with a deterministic
CycloneDX 1.5 snapshot in [`SBOM.cdx.json`](SBOM.cdx.json). Regenerate and
verify them with:

```bash
pnpm licenses:report
pnpm licenses:check
```

## Required attribution

### libvips / `@img/sharp-libvips-*`

- **License**: LGPL-3.0-or-later
- **Dependency path**: `next -> sharp -> @img/sharp-libvips-*`
- **Project**: <https://github.com/libvips/libvips>
- **LGPL text**: <https://www.gnu.org/licenses/lgpl-3.0.html>
- **Notes**: Qingjian does not modify libvips. Distributors must preserve the
  license notice and comply with relinking and source-availability requirements.
  See [`LICENSE_EXCEPTIONS.md`](LICENSE_EXCEPTIONS.md).

### `caniuse-lite`

- **License**: CC-BY-4.0
- **Dependency path**: `next -> caniuse-lite`
- **Project and data source**: <https://github.com/browserslist/caniuse-lite>
- **License text**: <https://creativecommons.org/licenses/by/4.0/>

## Other production dependencies

All other detected production dependencies use permissive licenses including
MIT, Apache-2.0, ISC, BSD-3-Clause, MIT-0, Unlicense, CC0-1.0 or documented
permissive combinations. Package names, versions and SPDX expressions are kept
in `THIRD_PARTY_LICENSES.json`; the file is validated in CI against the current
lockfile.

Current platform-independent production snapshot (2026-12-19): **109 packages**
— MIT 84, ISC 11, Apache-2.0 8, BSD-3-Clause 2, CC-BY-4.0 1, MIT-0 1,
Unlicense 1, and MIT/CC0-1.0 dual-licensed 1. Platform-specific optional native
binaries are validated on each operating system before filtering, so the
checked-in inventory and SBOM remain identical on Linux, macOS and Windows.
The reviewed LGPL libvips binary remains documented below and in
`LICENSE_EXCEPTIONS.md`.

Release artifacts should include:

- this notice and the full `LICENSE` text;
- `THIRD_PARTY_LICENSES.json`;
- a generated SBOM (or the checked-in `SBOM.cdx.json` snapshot);
- checksums, provenance attestations and signatures.
