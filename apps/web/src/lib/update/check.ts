/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { APP_VERSION } from "@/lib/version";

import { isNewerVersion } from "./semver";

export type UpdateCheckStatus = "update_available" | "up_to_date" | "unavailable" | "disabled";

export interface UpdateCheckResult {
  status: UpdateCheckStatus;
  currentVersion: string;
  latestVersion?: string;
  releaseUrl?: string;
  releaseNotes?: string;
  publishedAt?: string;
  checkedAt: string;
  error?: string;
}

const DEFAULT_RELEASE_URL = "https://api.github.com/repos/weinotes/qingjian/releases/latest";
const CACHE_TTL_MS = 30 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8000;

interface CachedResult {
  result: UpdateCheckResult;
  expiresAt: number;
}

const globalForUpdateCheck = globalThis as unknown as {
  __qingjianUpdateCheck?: CachedResult;
};

export function clearUpdateCheckCache(): void {
  globalForUpdateCheck.__qingjianUpdateCheck = undefined;
}

function unavailable(error: string, checkedAt: string): UpdateCheckResult {
  return { status: "unavailable", currentVersion: APP_VERSION, checkedAt, error };
}

interface ReleasePayload {
  tag_name?: unknown;
  html_url?: unknown;
  body?: unknown;
  published_at?: unknown;
  draft?: unknown;
  prerelease?: unknown;
}

/**
 * Checks the configured release feed for a newer version. Safe to call when
 * the deployment has no outbound network: failures surface as `unavailable`
 * and never throw.
 */
export async function checkForUpdates(options: { force?: boolean } = {}): Promise<UpdateCheckResult> {
  const checkedAt = new Date().toISOString();
  if ((process.env.UPDATE_CHECK_DISABLED ?? "").trim().toLowerCase() === "true") {
    return { status: "disabled", currentVersion: APP_VERSION, checkedAt };
  }

  const cached = globalForUpdateCheck.__qingjianUpdateCheck;
  if (!options.force && cached && cached.expiresAt > Date.now()) {
    return cached.result;
  }

  const url = process.env.UPDATE_CHECK_URL?.trim() || DEFAULT_RELEASE_URL;
  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        accept: "application/vnd.github+json",
        "user-agent": `qingjian/${APP_VERSION}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      return unavailable(`更新服务返回 HTTP ${response.status}`, checkedAt);
    }
    const payload = (await response.json()) as ReleasePayload;
    if (payload.draft === true || typeof payload.tag_name !== "string") {
      return unavailable("未找到有效的版本信息", checkedAt);
    }
    const latestVersion = payload.tag_name.replace(/^v/i, "");
    const result: UpdateCheckResult = {
      status: isNewerVersion(latestVersion, APP_VERSION) ? "update_available" : "up_to_date",
      currentVersion: APP_VERSION,
      latestVersion,
      releaseUrl: typeof payload.html_url === "string" ? payload.html_url : undefined,
      releaseNotes: typeof payload.body === "string" ? payload.body.slice(0, 4000) : undefined,
      publishedAt: typeof payload.published_at === "string" ? payload.published_at : undefined,
      checkedAt,
    };
    globalForUpdateCheck.__qingjianUpdateCheck = {
      result,
      expiresAt: Date.now() + CACHE_TTL_MS,
    };
    return result;
  } catch (error) {
    const message =
      error instanceof Error && error.name === "TimeoutError"
        ? "检查更新超时，请稍后重试"
        : "无法连接到更新服务";
    return unavailable(message, checkedAt);
  }
}
