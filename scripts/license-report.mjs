#!/usr/bin/env node
/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const reportPath = path.join(root, "THIRD_PARTY_LICENSES.json");
const sbomPath = path.join(root, "SBOM.cdx.json");
const noticesPath = path.join(root, "THIRD_PARTY_NOTICES.md");
const exceptionsPath = path.join(root, "LICENSE_EXCEPTIONS.md");
const workspaces = [
  "apps/web",
  "apps/worker",
  "packages/config",
  "packages/core",
  "packages/shared",
  "packages/tokens",
  "packages/ui",
];

const writeMode = process.argv.includes("--write");
const checkMode = process.argv.includes("--check");
if (!writeMode && !checkMode) {
  console.error("Usage: node scripts/license-report.mjs --write|--check");
  process.exit(2);
}

function collectWorkspaceLicenses(workspace) {
  const cwd = path.join(root, workspace);
  const packageFile = path.join(cwd, "package.json");
  if (!existsSync(packageFile)) return [];
  const raw = execFileSync("pnpm", ["licenses", "list", "--prod", "--json"], {
    cwd,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
  const groups = JSON.parse(raw);
  if (!groups || Array.isArray(groups)) return [];

  const entries = [];
  for (const [license, packages] of Object.entries(groups)) {
    if (!Array.isArray(packages)) continue;
    for (const item of packages) {
      if (!item?.name || !Array.isArray(item.versions)) continue;
      for (const version of item.versions) {
        if (typeof version === "string" && version.length > 0) {
          entries.push({ name: item.name, version, license });
        }
      }
    }
  }
  return entries;
}

function collectComponents() {
  const byKey = new Map();
  for (const workspace of workspaces) {
    for (const item of collectWorkspaceLicenses(workspace)) {
      byKey.set(`${item.name}@${item.version}`, item);
    }
  }
  return [...byKey.values()].sort(
    (left, right) =>
      compareText(left.name, right.name) || compareText(left.version, right.version),
  );
}

function compareText(left, right) {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function collectPlatformSpecificPackageNames() {
  const lockfilePath = path.join(root, "pnpm-lock.yaml");
  if (!existsSync(lockfilePath)) return new Set();

  const names = new Set();
  const lines = readFileSync(lockfilePath, "utf8").split(/\r?\n/);
  let inPackagesSection = false;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (line === "packages:") {
      inPackagesSection = true;
      continue;
    }
    if (inPackagesSection && /^\S/.test(line)) {
      inPackagesSection = false;
      continue;
    }
    if (!inPackagesSection) continue;

    const header = line.match(/^  (?:'([^']+)'|([^\s:][^:]*)):\s*$/);
    if (!header) continue;
    const key = header[1] ?? header[2];
    const versionAt = key.lastIndexOf("@");
    if (versionAt <= 0) continue;

    let isPlatformSpecific = false;
    for (let childIndex = index + 1; childIndex < lines.length; childIndex += 1) {
      const child = lines[childIndex];
      if (!child.startsWith("    ")) break;
      if (/^    (?:os|cpu|libc):/.test(child)) {
        isPlatformSpecific = true;
        break;
      }
    }

    if (isPlatformSpecific) {
      names.add(key.slice(0, versionAt));
    }
  }

  return names;
}

function isApprovedLgpl(component) {
  return (
    component.name.startsWith("@img/sharp-libvips-") &&
    component.license === "LGPL-3.0-or-later"
  );
}

function licenseTokens(expression) {
  return expression
    .toUpperCase()
    .replace(/[()]/g, " ")
    .split(/\s+(?:OR|AND)\s+|\s+/)
    .map((token) => token.trim())
    .filter(Boolean);
}

function isForbidden(component) {
  if (isApprovedLgpl(component)) return false;
  return licenseTokens(component.license).some(
    (token) =>
      token === "UNKNOWN" ||
      token === "UNLICENSED" ||
      token.startsWith("AGPL-") ||
      (token.includes("GPL-") && !token.startsWith("LGPL-")),
  );
}

const installedComponents = collectComponents();
const platformSpecificPackageNames = collectPlatformSpecificPackageNames();
const components = installedComponents.filter(
  (component) => !platformSpecificPackageNames.has(component.name),
);
const appVersion = JSON.parse(
  readFileSync(path.join(root, "apps/web/package.json"), "utf8"),
).version;
const report = {
  schemaVersion: 1,
  generator: "scripts/license-report.mjs",
  source: "pnpm licenses list --prod --json",
  platformSpecificOptionalExcluded: true,
  components,
};
const serialized = `${JSON.stringify(report, null, 2)}\n`;

function packageUrl(component) {
  const encodedName = component.name.startsWith("@")
    ? `%40${component.name.slice(1).replace("/", "%2F")}`
    : component.name.replace("/", "%2F");
  return `pkg:npm/${encodedName}@${component.version}`;
}

function cycloneDxLicense(expression) {
  return /[()]|\s+(?:OR|AND)\s+/i.test(expression)
    ? { expression }
    : { license: { id: expression } };
}

const sbom = {
  bomFormat: "CycloneDX",
  specVersion: "1.5",
  version: 1,
  metadata: {
    component: {
      type: "application",
      "bom-ref": `pkg:npm/qingjian@${appVersion}`,
      name: "qingjian",
      version: appVersion,
      licenses: [{ license: { id: "Apache-2.0" } }],
    },
  },
  components: components.map((component) => ({
    type: "library",
    "bom-ref": packageUrl(component),
    name: component.name,
    version: component.version,
    licenses: [cycloneDxLicense(component.license)],
  })),
};
const serializedSbom = `${JSON.stringify(sbom, null, 2)}\n`;

if (writeMode) {
  writeFileSync(reportPath, serialized);
  writeFileSync(sbomPath, serializedSbom);
  console.log(
    `Wrote ${components.length} unique production packages to THIRD_PARTY_LICENSES.json and SBOM.cdx.json`,
  );
}

const errors = [];
const forbidden = installedComponents.filter(isForbidden);
for (const component of forbidden) {
  errors.push(`Disallowed license: ${component.name}@${component.version} (${component.license})`);
}

if (checkMode) {
  if (!existsSync(reportPath)) {
    errors.push("THIRD_PARTY_LICENSES.json is missing; run pnpm licenses:report");
  } else if (readFileSync(reportPath, "utf8") !== serialized) {
    errors.push("THIRD_PARTY_LICENSES.json is stale; run pnpm licenses:report");
  }
  if (!existsSync(sbomPath)) {
    errors.push("SBOM.cdx.json is missing; run pnpm licenses:report");
  } else if (readFileSync(sbomPath, "utf8") !== serializedSbom) {
    errors.push("SBOM.cdx.json is stale; run pnpm licenses:report");
  }

  const notices = existsSync(noticesPath) ? readFileSync(noticesPath, "utf8") : "";
  const exceptions = existsSync(exceptionsPath) ? readFileSync(exceptionsPath, "utf8") : "";
  if (!notices.includes("@img/sharp-libvips")) {
    errors.push("THIRD_PARTY_NOTICES.md must attribute @img/sharp-libvips");
  }
  if (!notices.includes("caniuse-lite")) {
    errors.push("THIRD_PARTY_NOTICES.md must attribute caniuse-lite");
  }
  if (!exceptions.includes("@img/sharp-libvips-")) {
    errors.push("LICENSE_EXCEPTIONS.md must document @img/sharp-libvips");
  }
}

if (errors.length > 0) {
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

const counts = new Map();
for (const component of components) {
  counts.set(component.license, (counts.get(component.license) ?? 0) + 1);
}
const summary = [...counts.entries()]
  .sort(([left], [right]) => left.localeCompare(right))
  .map(([license, count]) => `${license}=${count}`)
  .join(", ");
console.log(
  `License policy passed for ${installedComponents.length} installed packages; ${components.length} platform-independent components recorded: ${summary}`,
);
