# Governance

Author: Davey Wong <wgwcko@gmail.com>

## Project Roles

- **Maintainer**: Davey Wong (`@weinotes`) is the current project maintainer and
  release manager.
- **Contributors**: anyone who submits an issue, documentation improvement, test,
  or code change under the project license and DCO.
- **Security reporters**: community members reporting vulnerabilities privately.

Additional maintainers may be added after a sustained record of quality
contributions and review participation.

## Decision Making

- Routine fixes and documentation changes are decided by lazy consensus on
  issues or pull requests.
- The maintainer makes the final decision when consensus is not reached.
- Significant architecture, security, licensing, payment, data-model, or
  compatibility changes require a written proposal in an issue or pull request.
- Breaking changes require a migration path and a documented deprecation period.

## Contribution Licensing

- Project code, documentation, and assets are licensed under Apache-2.0 unless a
  file explicitly states otherwise.
- Every commit must include a Developer Certificate of Origin sign-off:

```text
Signed-off-by: Name <email@example.org>
```

- Contributions are accepted under the project license; the project does not
  currently require a separate CLA.

## Releases

- Releases follow Semantic Versioning and Keep a Changelog.
- A release requires passing CI, a signed `v*` tag, release notes, checksums,
  an SBOM, build provenance, and signatures.
- Published artifacts and tags are immutable.

## Security

- Vulnerabilities are handled privately according to [SECURITY.md](SECURITY.md).
- Security reports receive an initial response within 24 hours.
- Sensitive configuration and personal data are never committed to the
  repository.

## Changes to Governance

Governance changes are proposed by pull request and take effect after
maintainer approval and documentation updates.
