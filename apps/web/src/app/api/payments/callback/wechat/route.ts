/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  decryptWechatResource,
  verifyWechatCallbackSignature,
} from "@qingjian/core";

import { getWechatPayConfig } from "@/lib/payments/config";
import { settleOnlinePayment } from "@/lib/payments/settle";

export const dynamic = "force-dynamic";

interface WechatCallbackBody {
  event_type?: string;
  resource?: { ciphertext?: string; nonce?: string; associated_data?: string };
}

interface WechatTransaction {
  out_trade_no?: string;
  transaction_id?: string;
  trade_state?: string;
  amount?: { total?: number };
}

export async function POST(request: Request) {
  const config = await getWechatPayConfig();
  if (!config) {
    return Response.json({ code: "FAIL", message: "wechat pay not configured" }, { status: 503 });
  }

  const body = await request.text();
  const verified = verifyWechatCallbackSignature({
    timestamp: request.headers.get("wechatpay-timestamp") ?? "",
    nonce: request.headers.get("wechatpay-nonce") ?? "",
    signature: request.headers.get("wechatpay-signature") ?? "",
    body,
    platformCertPem: config.platformCertPem,
  });
  if (!verified) {
    return Response.json({ code: "FAIL", message: "invalid signature" }, { status: 401 });
  }

  let parsed: WechatCallbackBody;
  try {
    parsed = JSON.parse(body) as WechatCallbackBody;
  } catch {
    return Response.json({ code: "FAIL", message: "invalid body" }, { status: 400 });
  }
  const resource = parsed.resource;
  if (!resource?.ciphertext || !resource.nonce) {
    return Response.json({ code: "FAIL", message: "missing resource" }, { status: 400 });
  }

  let transaction: WechatTransaction;
  try {
    transaction = JSON.parse(
      decryptWechatResource(
        {
          ciphertext: resource.ciphertext,
          nonce: resource.nonce,
          associatedData: resource.associated_data,
        },
        config.apiV3Key,
      ),
    ) as WechatTransaction;
  } catch {
    return Response.json({ code: "FAIL", message: "decrypt failed" }, { status: 400 });
  }

  if (transaction.trade_state !== "SUCCESS") {
    return Response.json({ code: "SUCCESS", message: "ignored" });
  }
  if (
    !transaction.out_trade_no ||
    !transaction.transaction_id ||
    typeof transaction.amount?.total !== "number"
  ) {
    return Response.json({ code: "FAIL", message: "incomplete transaction" }, { status: 400 });
  }

  const result = await settleOnlinePayment({
    orderNo: transaction.out_trade_no,
    channel: "wechat",
    channelTradeNo: transaction.transaction_id,
    amountFen: transaction.amount.total,
    rawPayload: transaction,
  });

  if (result.status === "paid" || result.status === "already_paid") {
    return Response.json({ code: "SUCCESS", message: "成功" });
  }
  if (result.status === "failed") {
    return Response.json({ code: "FAIL", message: "retry later" }, { status: 500 });
  }
  return Response.json({ code: "FAIL", message: result.status }, { status: 400 });
}
