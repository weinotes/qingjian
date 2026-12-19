/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

export type ReconcileChannelState =
  | "SUCCESS"
  | "NOTPAY"
  | "CLOSED"
  | "NOT_FOUND"
  | "OTHER"
  | "UNKNOWN";

export type ReconcileAction = "recover" | "close" | "mismatch" | "pending" | "skip";

/** Decides how to reconcile one local online payment against the channel's queried state. */
export function decideReconcileAction(input: {
  localStatus: "pending" | "paid";
  channelState: ReconcileChannelState;
  channelAmountFen?: number;
  orderAmountFen: number;
}): ReconcileAction {
  if (input.localStatus === "paid") return "skip";
  switch (input.channelState) {
    case "SUCCESS":
      return input.channelAmountFen === input.orderAmountFen ? "recover" : "mismatch";
    case "CLOSED":
    case "NOT_FOUND":
      return "close";
    case "NOTPAY":
    case "OTHER":
    case "UNKNOWN":
    default:
      return "pending";
  }
}
