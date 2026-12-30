/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const WEB_SRC = fileURLToPath(new URL("../..", import.meta.url));
const API_DIR = join(WEB_SRC, "app", "api", "v1");
const SPEC_PATH = fileURLToPath(new URL("../../../../../docs/openapi.json", import.meta.url));

interface OpenApiOperation {
  operationId?: string;
  responses?: Record<string, unknown>;
}

interface OpenApiDocument {
  openapi: string;
  security?: unknown[];
  paths: Record<string, Record<string, OpenApiOperation>>;
  components?: { securitySchemes?: Record<string, unknown> };
}

function collectRouteFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) files.push(...collectRouteFiles(full));
    else if (entry === "route.ts") files.push(full);
  }
  return files;
}

function routeFileToPath(file: string): string {
  const relativeDir = relative(join(WEB_SRC, "app"), join(file, ".."));
  const segments = relativeDir.split(sep).map((segment) => {
    const dynamic = /^\[(.+)\]$/.exec(segment);
    return dynamic ? `{${dynamic[1]}}` : segment;
  });
  return `/${segments.join("/")}`;
}

function exportedMethods(source: string): string[] {
  return [...source.matchAll(/export\s+async\s+function\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g)]
    .map((match) => match[1] as string)
    .sort();
}

describe("Open API contract (/api/v1)", () => {
  const spec = JSON.parse(readFileSync(SPEC_PATH, "utf8")) as OpenApiDocument;
  const routeFiles = collectRouteFiles(API_DIR);

  it("documents every /api/v1 route with the exact same paths", () => {
    const actualPaths = routeFiles.map(routeFileToPath).sort();
    const documentedPaths = Object.keys(spec.paths).sort();
    expect(documentedPaths).toEqual(actualPaths);
  });

  it("documents the same HTTP methods as the route handlers", () => {
    const mismatches: string[] = [];
    for (const file of routeFiles) {
      const path = routeFileToPath(file);
      const actual = exportedMethods(readFileSync(file, "utf8"));
      const operationKeys = Object.keys(spec.paths[path] ?? {})
        .filter((key) => key !== "parameters")
        .map((key) => key.toUpperCase())
        .sort();
      if (JSON.stringify(actual) !== JSON.stringify(operationKeys)) {
        mismatches.push(`${path}: handlers=[${actual.join(",")}] spec=[${operationKeys.join(",")}]`);
      }
    }
    expect(mismatches).toEqual([]);
  });

  it("declares bearer auth, documented responses and unique operation IDs", () => {
    expect(spec.openapi.startsWith("3.")).toBe(true);
    expect(spec.components?.securitySchemes?.bearerAuth).toBeTruthy();
    expect(spec.security).toEqual([{ bearerAuth: [] }]);
    expect(spec.paths["/api/v1/meta"]?.get?.responses?.["401"]).toBeTruthy();

    const operationIds: string[] = [];
    for (const [path, operations] of Object.entries(spec.paths)) {
      for (const [method, operation] of Object.entries(operations)) {
        if (method === "parameters") continue;
        expect(operation.operationId, `${method.toUpperCase()} ${path}`).toBeTruthy();
        expect(operation.responses?.["200"], `${method.toUpperCase()} ${path}`).toBeTruthy();
        expect(operation.responses?.["401"], `${method.toUpperCase()} ${path}`).toBeTruthy();
        operationIds.push(operation.operationId as string);
      }
    }
    expect(new Set(operationIds).size).toBe(operationIds.length);
  });
});
