# Security Policy

Author: Davey Wong <wgwcko@gmail.com>

## Supported Versions

| Version | Security support |
| --- | --- |
| `0.2.x` | Supported |
| `0.1.x` | Security fixes where practical |
| Earlier versions | Upgrade to a supported release |

Once `v1.0.0` is released, each major version will receive security patches for
at least 6 months after the next major version is published.

## Reporting a Vulnerability

Please do not open public issues for security vulnerabilities.

Preferred channel:

- [GitHub private vulnerability reporting](https://github.com/weinotes/qingjian/security/advisories/new)

Alternative private channel:

- Email **wgwcko@gmail.com** with the subject prefix `[Qingjian Security]`.

Include:

- affected version and commit;
- deployment mode;
- reproduction steps or proof of concept;
- impact assessment;
- any suggested fix or mitigation.

Response targets:

- Initial acknowledgment: within **24 hours**;
- Status update: within **3 business days**;
- Coordinated disclosure after a fix or mitigation is available.

We will credit reporters unless anonymity is requested.

## Scope

In scope: vulnerabilities in this repository, official release artifacts and
Docker images, and documented deployment configurations, including
authentication bypass, authorization flaws, payment or order manipulation, data
leakage, injection, file upload issues, and insecure defaults.

Out of scope: issues caused solely by the deploying organization's server, DNS,
proxy, or third-party account configuration; unsupported versions; and reports
requiring physical access to the server.
