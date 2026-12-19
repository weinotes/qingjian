/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { verifyAlipayNotify } from "@qingjian/core";

import { getAlipayConfig } from "@/lib/payments/config";
import { settleOnlinePayment } from "@/lib/payments/settle";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const config = await getAlipayConfig();
  if (!config) return new Response("failure", { status: 503 });

  const raw = await request.text();
  const params: Record<string, string> = {};
  new URLSearchParams(raw).forEach((value, key) => {
    params[key] = value;
  });

  if (!verifyAlipayNotify(params, config.alipayPublicKeyPem)) {
    return new Response("failure", { status: 400 });
  }
  if (params.app_id && params.app_id !== config.appId) {
    return new Response("failure", { status: 400 });
  }

  const status = params.trade_status;
  if (status !== "TRADE_SUCCESS" && status !== "TRADE_FINISHED") {
    return new Response("success");
  }
  const total = Number(params.total_amount);
  const orderNo = params.out_trade_no;
  const tradeNo = params.trade_no;
  if (!orderNo || !tradeNo || !Number.isFinite(total) || total <= 0) {
    return new Response("failure", { status: 400 });
  }

  const result = await settleOnlinePayment({
    orderNo,
    channel: "alipay",
    channelTradeNo: tradeNo,
    amountFen: Math.round(total * 100),
    rawPayload: params,
  });

  if (result.status === "paid" || result.status === "already_paid") {
    return new Response("success");
  }
  if (result.status === "failed") {
    return new Response("failure", { status: 500 });
  }
  return new Response("failure", { status: 400 });
}
