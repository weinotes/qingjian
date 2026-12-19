/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  createCipheriv,
  createDecipheriv,
  createSign,
  createVerify,
  randomBytes,
} from "node:crypto";

export interface WechatPayConfig {
  mchid: string;
  appid: string;
  apiV3Key: string;
  certSerial: string;
  privateKeyPem: string;
  /** PEM of the WeChat Pay platform certificate used to verify callbacks. */
  platformCertPem: string;
  notifyUrl?: string;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

const DEFAULT_BASE = "https://api.mch.weixin.qq.com";

function normalizePem(value: string | undefined): string {
  return (value ?? "").replace(/\\n/g, "\n").trim();
}

export function resolveWechatPayConfig(env: NodeJS.ProcessEnv = process.env): WechatPayConfig | null {
  const mchid = env.WECHAT_PAY_MCHID?.trim();
  const appid = env.WECHAT_PAY_APPID?.trim();
  const apiV3Key = env.WECHAT_PAY_API_V3_KEY?.trim();
  const certSerial = env.WECHAT_PAY_CERT_SERIAL?.trim();
  const privateKeyPem = normalizePem(env.WECHAT_PAY_PRIVATE_KEY);
  const platformCertPem = normalizePem(env.WECHAT_PAY_PLATFORM_CERT);
  if (!mchid || !appid || !apiV3Key || !certSerial || !privateKeyPem || !platformCertPem) return null;
  return {
    mchid,
    appid,
    apiV3Key,
    certSerial,
    privateKeyPem,
    platformCertPem,
    notifyUrl: env.WECHAT_PAY_NOTIFY_URL?.trim() || undefined,
  };
}

export function buildWechatAuthorization(input: {
  method: string;
  urlPath: string;
  body: string;
  mchid: string;
  certSerial: string;
  privateKeyPem: string;
  timestamp?: string;
  nonce?: string;
}): string {
  const timestamp = input.timestamp ?? String(Math.floor(Date.now() / 1000));
  const nonce = input.nonce ?? randomBytes(16).toString("hex");
  const message = `${input.method}\n${input.urlPath}\n${timestamp}\n${nonce}\n${input.body}\n`;
  const signer = createSign("RSA-SHA256");
  signer.update(message);
  signer.end();
  const signature = signer.sign(input.privateKeyPem, "base64");
  return `WECHATPAY2-SHA256-RSA2048 mchid="${input.mchid}",nonce_str="${nonce}",timestamp="${timestamp}",serial_no="${input.certSerial}",signature="${signature}"`;
}

export interface WechatNativeOrderResult {
  ok: boolean;
  codeUrl?: string;
  error?: string;
}

export async function createWechatNativeOrder(
  config: WechatPayConfig,
  input: { orderNo: string; description: string; amountFen: number; notifyUrl: string },
  fetchImpl: FetchLike = fetch,
  baseUrl: string = DEFAULT_BASE,
): Promise<WechatNativeOrderResult> {
  const urlPath = "/v3/pay/transactions/native";
  const body = JSON.stringify({
    appid: config.appid,
    mchid: config.mchid,
    description: input.description,
    out_trade_no: input.orderNo,
    notify_url: input.notifyUrl,
    amount: { total: input.amountFen, currency: "CNY" },
  });
  try {
    const authorization = buildWechatAuthorization({
      method: "POST",
      urlPath,
      body,
      mchid: config.mchid,
      certSerial: config.certSerial,
      privateKeyPem: config.privateKeyPem,
    });
    const response = await fetchImpl(`${baseUrl}${urlPath}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        authorization,
      },
      body,
      signal: AbortSignal.timeout(10000),
    });
    const text = await response.text();
    if (!response.ok) {
      return { ok: false, error: `微信下单失败（HTTP ${response.status}）：${text.slice(0, 200)}` };
    }
    const parsed = JSON.parse(text) as { code_url?: string };
    if (!parsed.code_url) return { ok: false, error: "微信下单未返回 code_url" };
    return { ok: true, codeUrl: parsed.code_url };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "微信下单异常" };
  }
}

export function verifyWechatCallbackSignature(input: {
  timestamp: string;
  nonce: string;
  body: string;
  signature: string;
  platformCertPem: string;
}): boolean {
  try {
    const message = `${input.timestamp}\n${input.nonce}\n${input.body}\n`;
    const verifier = createVerify("RSA-SHA256");
    verifier.update(message);
    verifier.end();
    return verifier.verify(input.platformCertPem, input.signature, "base64");
  } catch {
    return false;
  }
}

export interface WechatCallbackResource {
  ciphertext: string;
  nonce: string;
  associatedData?: string;
}

/** Decrypts the AES-256-GCM `resource` block of a WeChat Pay V3 callback. */
export function decryptWechatResource(resource: WechatCallbackResource, apiV3Key: string): string {
  const key = Buffer.from(apiV3Key, "utf8");
  if (key.length !== 32) throw new Error("WECHAT_PAY_API_V3_KEY must be 32 bytes");
  const data = Buffer.from(resource.ciphertext, "base64");
  if (data.length <= 16) throw new Error("ciphertext too short");
  const authTag = data.subarray(data.length - 16);
  const encrypted = data.subarray(0, data.length - 16);
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(resource.nonce, "utf8"));
  decipher.setAuthTag(authTag);
  if (resource.associatedData) {
    decipher.setAAD(Buffer.from(resource.associatedData, "utf8"));
  }
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}

/** Helper used by tests and tooling to produce a valid encrypted resource. */
export function encryptWechatResource(
  payload: string,
  input: { apiV3Key: string; nonce: string; associatedData?: string },
): string {
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(input.apiV3Key, "utf8"), Buffer.from(input.nonce, "utf8"));
  if (input.associatedData) cipher.setAAD(Buffer.from(input.associatedData, "utf8"));
  const encrypted = Buffer.concat([cipher.update(payload, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([encrypted, tag]).toString("base64");
}

export interface WechatOrderQueryResult {
  ok: boolean;
  state?: "SUCCESS" | "NOTPAY" | "CLOSED" | "NOT_FOUND" | "OTHER";
  transactionId?: string;
  amountFen?: number;
  error?: string;
}

export async function queryWechatOrder(
  config: WechatPayConfig,
  outTradeNo: string,
  fetchImpl: FetchLike = fetch,
  baseUrl: string = DEFAULT_BASE,
): Promise<WechatOrderQueryResult> {
  const urlPath = `/v3/pay/transactions/out-trade-no/${encodeURIComponent(outTradeNo)}?mchid=${encodeURIComponent(config.mchid)}`;
  try {
    const authorization = buildWechatAuthorization({
      method: "GET",
      urlPath,
      body: "",
      mchid: config.mchid,
      certSerial: config.certSerial,
      privateKeyPem: config.privateKeyPem,
    });
    const response = await fetchImpl(`${baseUrl}${urlPath}`, {
      method: "GET",
      headers: { accept: "application/json", authorization },
      signal: AbortSignal.timeout(10000),
    });
    if (response.status === 404) return { ok: true, state: "NOT_FOUND" };
    const text = await response.text();
    if (!response.ok) {
      return { ok: false, error: `微信查单失败（HTTP ${response.status}）：${text.slice(0, 200)}` };
    }
    const parsed = JSON.parse(text) as {
      trade_state?: string;
      transaction_id?: string;
      amount?: { total?: number };
    };
    const known = ["SUCCESS", "NOTPAY", "CLOSED"];
    return {
      ok: true,
      state: (known.includes(parsed.trade_state ?? "") ? parsed.trade_state : "OTHER") as
        | "SUCCESS"
        | "NOTPAY"
        | "CLOSED"
        | "OTHER",
      transactionId: parsed.transaction_id,
      amountFen: parsed.amount?.total,
    };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "微信查单异常" };
  }
}
