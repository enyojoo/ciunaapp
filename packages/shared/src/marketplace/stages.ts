/**
 * The order ladder: one place that says where an order stands and what its one main button is, for every fulfilment mode.
 * The database keeps three active states (accepted, in_progress, fulfilled). "Ready", "Out for delivery" and "Delivery arranged" are events,
 * so the ladder is read from the seller status, the actions the API allows and a few facts about the order.
 *
 *   pickup            New: Accept            Preparing: Ready for pickup      Ready: Hand over (or Complete when nobody collected it)
 *   own delivery      New: Accept            Preparing: Out for delivery      Ready: Mark delivered
 *   delivery request  New: Accept            Preparing: Arrange delivery      Ready: Mark delivered (the carrier is arranged)
 *   digital, booking  New: Accept            Preparing: Fulfil / Complete     (no Ready step)
 *
 * Accepting an order that has a preparing step also starts it (the API does both), and so does the first later step for an order accepted before that.
 * So "Start preparing" is never a button: an order waiting in `accepted` shows the same next step as one already in progress.
 */
export type BoardColumn = "new" | "preparing" | "ready"
export type LadderAction = "accept" | "start" | "ready" | "out_for_delivery" | "arrange_delivery" | "handover" | "complete" | "deliver" | "fulfill"

export interface LadderInput {
  mode: string
  status: "new" | "accepted" | "preparing" | "completed" | "cancelled" | string
  /** What the API says the seller may do now. */
  actions: readonly string[]
  /** Pickup marked ready, delivery marked out, or a delivery request arranged. */
  ready: boolean
  /** A pickup whose slot ended long ago and was not collected. */
  notCollected?: boolean
}
export interface Ladder { column: BoardColumn | null; primary: LadderAction | null; canReject: boolean }

/** Modes that have a preparing step before the order can leave. */
export const hasPreparingStep = (mode: string): boolean => mode === "pickup" || mode === "delivery" || mode === "delivery_request"

export function orderLadder(o: LadderInput): Ladder {
  const has = (a: string) => o.actions.includes(a)
  const canReject = o.status === "new" && has("reject")
  if (o.status === "new") return { column: "new", primary: has("accept") ? "accept" : null, canReject }
  if (o.status !== "accepted" && o.status !== "preparing") return { column: null, primary: null, canReject: false }
  if (o.mode === "pickup") {
    if (o.notCollected) return { column: "ready", primary: has("handover") ? "complete" : null, canReject }
    if (o.ready) return { column: "ready", primary: has("handover") ? "handover" : null, canReject }
    return { column: "preparing", primary: has("ready") ? "ready" : null, canReject }
  }
  if (o.mode === "delivery_request") {
    if (o.ready) return { column: "ready", primary: has("fulfill") ? "deliver" : null, canReject }
    return { column: "preparing", primary: has("arrange_delivery") ? "arrange_delivery" : null, canReject }
  }
  if (o.mode === "delivery") {
    if (o.ready) return { column: "ready", primary: has("fulfill") ? "deliver" : null, canReject }
    return { column: "preparing", primary: has("out_for_delivery") ? "out_for_delivery" : null, canReject }
  }
  // Digital goods and bookings: no ready step, one finishing action.
  return { column: "preparing", primary: has("fulfill") ? "fulfill" : null, canReject }
}
