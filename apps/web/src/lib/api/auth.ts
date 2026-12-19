/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { eq, setting } from "@qingjian/core";

import { getDb } from "@/lib/db";

import { apiTokensMatch } from "./token";

export interface ApiTokenRecord {
  hash?: string;
  prefix?: string;
  createdAt?: string;
  revoked?: boolean;
}

export async function getApiTokenRecord(): Promise<ApiTokenRecord | null> {
  const rows = await getDb().select().from(setting).where(eq(setting.key, "api.token"));
  return (rows[0]?.value as ApiTokenRecord | undefined) ?? null;
}

export async function authenticateApiRequest(request: Request): Promise<boolean> {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  const token = match?.[1]?.trim();
  if (!token) return false;
  const record = await getApiTokenRecord();
  if (!record?.hash || record.revoked) return false;
  return apiTokensMatch(token, record.hash);
}
