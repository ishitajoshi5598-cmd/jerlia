export type QuickOrderAction = "ACCEPTED" | "ON_HOLD" | "CANCELLED";

/** Mirrors the server's rules, which check every change again. */
const ACTIONS_BY_STATUS: Record<string, QuickOrderAction[]> = {
  PLACED: ["ACCEPTED", "ON_HOLD", "CANCELLED"],
  ACCEPTED: ["ON_HOLD", "CANCELLED"],
  IN_PRODUCTION: ["ON_HOLD", "CANCELLED"],
  QUALITY_CHECK: ["ON_HOLD"],
  READY_TO_SHIP: ["ON_HOLD", "CANCELLED"],
  ON_HOLD: ["CANCELLED"],
};

export function quickOrderActions(order: { fulfillmentStatus: string | null }): QuickOrderAction[] {
  return order.fulfillmentStatus ? (ACTIONS_BY_STATUS[order.fulfillmentStatus] ?? []) : [];
}
