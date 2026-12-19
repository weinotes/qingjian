/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { createSign, createVerify } from "node:crypto";

export interface AlipayConfig {
  appId: string;
  privateKeyPem: string;
  alipayPublicKeyPem: string;
  gatewayUrl: string;
}

const DEFAULT_GATEWAY = "https://openapi.alipay.com/gateway.do";

function normalizePem(value: string | undefined): string {
  return (value ?? "").replace(/\\n/g, "\n").trim();
}

export function resolveAlipayConfig(env: NodeJS.ProcessEnv = process.env): AlipayConfig | null {
  const appId = env.ALIPAY_APP_ID?.trim();
  const privateKeyPem = normalizePem(env.ALIPAY_PRIVATE_KEY);
  const alipayPublicKeyPem = normalizePem(env.ALIPAY_PUBLIC_KEY);
  if (!appId || !privateKeyPem || !alipayPublicKeyPem) return null;
  return {
    appId,
    privateKeyPem,
    alipayPublicKeyPem,
    gatewayUrl: env.ALIPAY_GATEWAY_URL?.trim() || DEFAULT_GATEWAY,
  };
}

function signContent(params: Record<string, string>, exclude: readonly string[]): string {
  return Object.keys(params)
    .filter((key) => !exclude.includes(key) && params[key] !== undefined && params[key] !== "")
    .sort()
    .map((key) => `${key}=${params[key] ?? ""}`)
    .join("&");
}

export function buildAlipaySignContent(params: Record<string, string>): string {
  // Request signing keeps sign_type; sign itself is excluded.
  return signContent(params, ["sign"]);
}

export function buildAlipayNotifySignContent(params: Record<string, string>): string {
  // Async notification verification excludes both sign and sign_type.
  return signContent(params, ["sign", "sign_type"]);
}

function signRsa2(content: string, privateKeyPem: string): string {
  const signer = createSign("RSA-SHA256");
  signer.update(content, "utf8");
  signer.end();
  return signer.sign(privateKeyPem, "base64");
}

function verifyRsa2(content: string, signature: string, publicKeyPem: string): boolean {
  try {
    const verifier = createVerify("RSA-SHA256");
    verifier.update(content, "utf8");
    verifier.end();
    return verifier.verify(publicKeyPem, signature, "base64");
  } catch {
    return false;
  }
}

function formatTimestamp(date: Date): string {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
  return parts;
}

/** Builds a redirect URL for Alipay's desktop web payment (alipay.trade.page.pay). */
export function buildAlipayPagePayUrl(
  config: AlipayConfig,
  input: {
    orderNo: string;
    subject: string;
    totalFen: number;
    notifyUrl: string;
    returnUrl?: string;
    timestamp?: Date;
  },
): string {
  const params: Record<string, string> = {
    app_id: config.appId,
    method: "alipay.trade.page.pay",
    format: "JSON",
    charset: "utf-8",
    sign_type: "RSA2",
    timestamp: formatTimestamp(input.timestamp ?? new Date()),
    version: "1.0",
    notify_url: input.notifyUrl,
    ...(input.returnUrl ? { return_url: input.returnUrl } : {}),
    biz_content: JSON.stringify({
      out_trade_no: input.orderNo,
      product_code: "FAST_INSTANT_TRADE_PAY",
      total_amount: (input.totalFen / 100).toFixed(2),
      subject: input.subject,
    }),
  };
  params.sign = signRsa2(buildAlipaySignContent(params), config.privateKeyPem);
  const query = new URLSearchParams(params).toString();
  return `${config.gatewayUrl}?${query}`;
}

export function verifyAlipayNotify(
  params: Record<string, string>,
  alipayPublicKeyPem: string,
): boolean {
  const signature = params.sign;
  if (!signature) return false;
  return verifyRsa2(buildAlipayNotifySignContent(params), signature, alipayPublicKeyPem);
}

export interface AlipayOrderQueryResult {
  ok: boolean;
  state?: "SUCCESS" | "NOTPAY" | "CLOSED" | "NOT_FOUND" | "OTHER";
  tradeNo?: string;
  amountFen?: number;
  error?: string;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Extracts the raw JSON text of a top-level node so response signatures verify against original bytes. */
function extractResponseNode(raw: string, nodeName: string): string | null {
  const marker = `"${nodeName}":`;
  const startMarker = raw.indexOf(marker);
  if (startMarker < 0) return null;
  const start = raw.indexOf("{", startMarker + marker.length);
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < raw.length; index++) {
    const char = raw[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth++;
    else if (char === "}") {
      depth--;
      if (depth === 0) return raw.slice(start, index + 1);
    }
  }
  return null;
}

export function buildAlipayQueryParams(
  config: AlipayConfig,
  outTradeNo: string,
  timestamp?: Date,
): Record<string, string> {
  const params: Record<string, string> = {
    app_id: config.appId,
    method: "alipay.trade.query",
    format: "JSON",
    charset: "utf-8",
    sign_type: "RSA2",
    timestamp: formatTimestamp(timestamp ?? new Date()),
    version: "1.0",
    biz_content: JSON.stringify({ out_trade_no: outTradeNo }),
  };
  params.sign = signRsa2(buildAlipaySignContent(params), config.privateKeyPem);
  return params;
}

export async function queryAlipayTrade(
  config: AlipayConfig,
  outTradeNo: string,
  fetchImpl: FetchLike = fetch,
): Promise<AlipayOrderQueryResult> {
  try {
    const params = buildAlipayQueryParams(config, outTradeNo);
    const response = await fetchImpl(config.gatewayUrl, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded;charset=utf-8" },
      body: new URLSearchParams(params).toString(),
      signal: AbortSignal.timeout(10000),
    });
    const raw = await response.text();
    if (!response.ok) {
      return { ok: false, error: `支付宝查单失败（HTTP ${response.status}）：${raw.slice(0, 200)}` };
    }
    let parsed: {
      sign?: string;
      alipay_trade_query_response?: {
        code?: string;
        sub_code?: string;
        trade_status?: string;
        trade_no?: string;
        total_amount?: string;
        msg?: string;
      };
      alipay_trade_query_response_verify?: unknown;
    };
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { ok: false, error: "支付宝查单响应不是合法 JSON" };
    }
    const node = parsed.alipay_trade_query_response;
    if (!node) return { ok: false, error: "支付宝查单响应缺少结果节点" };
    if (parsed.sign) {
      const nodeRaw = extractResponseNode(raw, "alipay_trade_query_response");
      if (!nodeRaw || !verifyRsa2(nodeRaw, parsed.sign, config.alipayPublicKeyPem)) {
        return { ok: false, error: "支付宝查单响应验签失败" };
      }
    }
    if (node.code !== "10000") {
      if (node.sub_code === "ACQ.TRADE_NOT_EXIST") return { ok: true, state: "NOT_FOUND" };
      return { ok: false, error: `支付宝查单错误：${node.sub_code ?? node.code ?? "unknown"} ${node.msg ?? ""}`.trim() };
    }
    const status = node.trade_status ?? "";
    const state =
      status === "TRADE_SUCCESS" || status === "TRADE_FINISHED"
        ? "SUCCESS"
        : status === "WAIT_BUYER_PAY"
          ? "NOTPAY"
          : status === "TRADE_CLOSED"
            ? "CLOSED"
            : "OTHER";
    const amount = node.total_amount ? Number(node.total_amount) : undefined;
    return {
      ok: true,
      state,
      tradeNo: node.trade_no,
      amountFen: amount !== undefined && Number.isFinite(amount) ? Math.round(amount * 100) : undefined,
    };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "支付宝查单异常" };
  }
}
