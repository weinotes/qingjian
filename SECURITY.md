# Security Policy

Author: Davey Wong <wgwcko@gmail.com> (https://www.guangweiblog.com)

## Supported Versions

Security fixes are provided for the latest minor release and the previous minor release. Once v1.0 is released, each major version receives security patches for at least 6 months after the next major is published. The current support matrix will be published here at release time.

## Reporting a Vulnerability

Please do not open public issues for security vulnerabilities.

- Report privately by email to **wgwcko@gmail.com** with the subject prefix `[Qingjian Security]`.
- Include: affected version, deployment mode (Docker Compose or development), reproduction steps, impact, and any suggested fix.
- You will receive an acknowledgment within 3 business days and a status update within 7 business days.
- Once a fix is released, we will publish a security advisory and credit reporters unless anonymity is requested.

## Scope

In scope: vulnerabilities in this repository, its official Docker images, and documented deployment setups (authentication bypass, authorization flaws, payment/order manipulation, data leakage, injection, insecure defaults).

Out of scope: issues caused solely by the deploying organization's server or DNS configuration, outdated unsupported versions, and reports requiring physical access to the server.
