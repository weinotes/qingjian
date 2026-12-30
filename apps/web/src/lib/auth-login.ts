/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

export interface LoginRequest {
  endpoint: "/api/auth/sign-in/email" | "/api/auth/sign-in/username";
  body: { email: string; password: string } | { username: string; password: string };
}

export function buildLoginRequest(account: string, password: string): LoginRequest {
  const identifier = account.trim();
  if (identifier.includes("@")) {
    return {
      endpoint: "/api/auth/sign-in/email",
      body: { email: identifier, password },
    };
  }
  return {
    endpoint: "/api/auth/sign-in/username",
    body: { username: identifier, password },
  };
}

/** Returns a safe same-origin path for post-login navigation. */
export function safeNextPath(value: string | undefined | null): string | null {
  const next = value?.trim();
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null;
  if (next.includes("\\")) return null;
  for (let index = 0; index < next.length; index += 1) {
    const code = next.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) return null;
  }
  return next;
}
