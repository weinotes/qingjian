/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

export interface SmsConfig {
  provider: "http";
  endpoint: string;
  token: string;
  signName?: string;
}

export interface SmsMessage {
  to: string;
  content: string;
}

export interface SmsSendResult {
  ok: boolean;
  error?: string;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * SMS is disabled unless SMS_PROVIDER=http with endpoint and token are set.
 * The HTTP driver forwards `{ to, content, sign }` as JSON with a bearer token
 * so any provider can be adapted behind a small relay without code changes.
 */
export function resolveSmsConfig(env: NodeJS.ProcessEnv = process.env): SmsConfig | null {
  const provider = env.SMS_PROVIDER?.trim().toLowerCase();
  if (provider !== "http") return null;
  const endpoint = env.SMS_HTTP_ENDPOINT?.trim();
  const token = env.SMS_HTTP_TOKEN?.trim();
  if (!endpoint || !token) return null;
  return { provider: "http", endpoint, token, signName: env.SMS_SIGN_NAME?.trim() || undefined };
}

export async function sendSms(
  config: SmsConfig,
  message: SmsMessage,
  fetchImpl: FetchLike = fetch,
): Promise<SmsSendResult> {
  try {
    const response = await fetchImpl(config.endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${config.token}`,
      },
      body: JSON.stringify({ to: message.to, content: message.content, sign: config.signName ?? null }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return { ok: false, error: `HTTP ${response.status}` };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "unknown error" };
  }
}

export async function sendSmsIfConfigured(
  message: SmsMessage,
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: FetchLike = fetch,
): Promise<boolean> {
  const config = resolveSmsConfig(env);
  if (!config) return false;
  const result = await sendSms(config, message, fetchImpl);
  if (!result.ok) {
    console.error("SMS send failed", result.error);
    return false;
  }
  return true;
}
