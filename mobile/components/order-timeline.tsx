import { useTranslation } from "react-i18next"
import { pickupStage, deliveryStage, type DeliveryArrangement } from "@ciuna/shared"
import { CollapsedProgress, type ProgressStep } from "@/components/detail-kit"

type Props = {
  order: {
    created_at: string
    payment_state: string
    fulfillment_state: string
    fulfillment_mode?: string
    line?: string
    events?: { kind: string; created_at: string }[]
    pickup_slot_end?: string | null
    pickup_code?: string | null
    delivery?: DeliveryArrangement | null
    snapshot?: { pickupPointName?: string }
  }
}

type Step = { key: string; label: string; state: "done" | "current" | "upcoming" | "stopped"; note?: string; noteWarn?: boolean }

/**
 * Customer view of one marketplace order. The API exposes three active fulfilment states
 * (accepted, in_progress, fulfilled), so for other orders "preparing" and "ready" both show as In progress.
 * Pickup orders get their own six steps (Preparing, Ready for pickup and Collected) and delivery requests five
 * (Delivery arranged, Delivered), with times from the order's events (paid, accept, start, ready, delivery_arranged, fulfill, cancel, refund).
 */
export function OrderTimeline({ order }: Props) {
  const { t, i18n } = useTranslation("app")
  const locale = i18n.resolvedLanguage || i18n.language || "en"
  const label = (key: string, fallback: string) => t(`marketplace.${key}`, { defaultValue: fallback })

  const f = order.fulfillment_state
  const p = order.payment_state
  const cancelled = f === "cancelled"
  const paid = ["paid", "refund_pending", "refunded"].includes(p) || ["accepted", "in_progress", "fulfilled"].includes(f)
  const accepted = ["accepted", "in_progress", "fulfilled"].includes(f)
  const inProgress = ["in_progress", "fulfilled"].includes(f)
  const fulfilled = f === "fulfilled"

  const mode = order.fulfillment_mode
  const hasEvent = (...kinds: string[]) => (order.events || []).some((e) => kinds.includes(e.kind))
  const ready = fulfilled || hasEvent("ready")
  const arranged = fulfilled || !!order.delivery || hasEvent("delivery_arranged")
  // [step key, done, label key]
  const flags: [string, boolean, string][] =
    mode === "pickup"
      ? [
          ["placed", true, "placed"],
          ["paid", paid, "paid"],
          ["accepted", accepted, "accepted"],
          ["in_progress", inProgress, "preparing"],
          ["ready", ready, "ready_pickup"],
          ["fulfilled", fulfilled, "collected"],
        ]
      : mode === "delivery"
      ? [
          ["placed", true, "placed"],
          ["paid", paid, "paid"],
          ["accepted", accepted, "accepted"],
          ["in_progress", inProgress, "preparing"],
          ["out", fulfilled || hasEvent("out_for_delivery"), "out_for_delivery"],
          ["fulfilled", fulfilled, "delivered"],
        ]
      : mode === "delivery_request"
        ? [
            ["placed", true, "placed"],
            ["paid", paid, "paid"],
            ["accepted", accepted, "accepted"],
            ["arranged", arranged, "dr_arranged"],
            ["fulfilled", fulfilled, "delivered"],
          ]
        : [
            ["placed", true, "placed"],
            ["paid", paid, "paid"],
            ["accepted", accepted, "accepted"],
            ["in_progress", inProgress, "in_progress"],
            ["fulfilled", fulfilled, "fulfilled"],
          ]
  const stage = pickupStage({ ...order, fulfillment_mode: mode })
  let currentSet = false
  const steps: Step[] = []
  for (const [key, done, labelKey] of flags) {
    const lbl = label(labelKey === "preparing" && order.line === "mart" ? "packing" : labelKey, labelKey)
    if (cancelled) {
      // Steps after a cancellation never happen; show the ones that did, then a stop.
      if (done) steps.push({ key, label: lbl, state: "done" })
      continue
    }
    if (done) {
      steps.push({ key, label: lbl, state: "done" })
    } else if (!currentSet) {
      steps.push({ key, label: lbl, state: "current" })
      currentSet = true
    } else {
      steps.push({ key, label: lbl, state: "upcoming" })
    }
  }
  // Short notes under steps that have not happened yet, or an amber one for a pickup nobody collected.
  const tm = (key: string, fallback: string) => t(`marketplace.timeline.${key}`, { defaultValue: fallback })
  for (const s of steps) {
    if (mode === "pickup" && s.key === "fulfilled" && s.state !== "done") {
      if (stage === "not_collected") {
        s.note = tm("notCollected", "Not collected. Message the seller to agree on a new time.")
        s.noteWarn = true
      } else if (s.state === "upcoming" || s.state === "current") s.note = tm("collectUpcoming", "When you collect it")
    }
    if (mode === "pickup" && s.key === "ready" && s.state === "done" && order.pickup_code && !fulfilled)
      s.note = t("marketplace.timeline.showCode", { code: order.pickup_code, defaultValue: "Show pickup code {{code}} to the seller." })
    if (mode === "delivery_request" && s.key === "arranged" && s.state === "current") s.note = tm("arrangedWaiting", "Waiting for the seller to add a carrier")
    if (mode === "delivery_request" && s.key === "arranged" && s.state === "done" && order.delivery)
      s.note = [order.delivery.carrier, order.delivery.etaText].filter(Boolean).join(" · ")
    if (mode === "delivery_request" && s.key === "fulfilled" && s.state !== "done") s.note = tm("deliveredUpcoming", "After the courier hands it over")
  }
  if (cancelled) steps.push({ key: "cancelled", label: label("cancelled", "Cancelled"), state: "stopped" })
  if (p === "refund_pending" || p === "refunded") {
    steps.push({ key: p, label: label(p, p), state: p === "refunded" ? "done" : "current" })
  }

  const fmt = (iso?: string | null) => {
    const d = iso ? new Date(iso) : null
    return d && !Number.isNaN(d.getTime()) ? d.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }) : ""
  }
  // The first time each thing happened (events arrive newest first).
  const at = (...kinds: string[]) => [...(order.events || [])].reverse().find((e) => kinds.includes(e.kind))?.created_at
  const times: Record<string, string> = {
    placed: fmt(order.created_at),
    paid: fmt(at("paid")),
    accepted: fmt(at("accept")),
    in_progress: fmt(at("start")),
    out: fmt(at("out_for_delivery")),
    ready: fmt(at("ready")),
    arranged: fmt(at("delivery_arranged")),
    fulfilled: fmt(at("fulfill")),
    cancelled: fmt(at("cancel")),
    refunded: fmt(at("refund")),
  }

  const progress: ProgressStep[] = steps.map((s) => ({ key: s.key, label: s.label, state: s.state, note: s.note, noteWarn: s.noteWarn, time: s.state !== "upcoming" && times[s.key] ? times[s.key] : undefined }))
  return <CollapsedProgress steps={progress} />
}

