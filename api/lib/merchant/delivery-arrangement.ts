import { assert } from "./errors"

export type ArrangementInput = {
  carrier: string
  feeAmount?: number
  feeCurrency?: string
  etaText?: string
  trackingUrl?: string
  trackingRef?: string
  note?: string
}

const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max)

/**
 * Validates what a seller records for a delivery request: who carries it, what it costs the buyer, when, and a tracking link.
 * Cost is optional; when given it needs a currency. A tracking link must be an http(s) address.
 */
export function cleanArrangement(body: Record<string, any>): ArrangementInput {
  const carrier = text(body.carrier, 80)
  assert(carrier.length > 0, "CARRIER_REQUIRED", 422)
  const out: ArrangementInput = { carrier }
  if (body.feeAmount != null && body.feeAmount !== "") {
    const fee = Number(body.feeAmount)
    assert(Number.isFinite(fee) && fee >= 0 && fee < 1e7, "DELIVERY_FEE_INVALID", 422)
    const currency = text(body.feeCurrency, 3).toUpperCase()
    assert(/^[A-Z]{3}$/.test(currency), "DELIVERY_FEE_CURRENCY_INVALID", 422)
    out.feeAmount = Math.round(fee * 100) / 100
    out.feeCurrency = currency
  }
  const eta = text(body.etaText, 120)
  if (eta) out.etaText = eta
  const url = text(body.trackingUrl, 500)
  if (url) {
    assert(/^https?:\/\/[^\s]+$/i.test(url), "TRACKING_URL_INVALID", 422)
    out.trackingUrl = url
  }
  const ref = text(body.trackingRef, 120)
  if (ref) out.trackingRef = ref
  const note = text(body.note, 500)
  if (note) out.note = note
  return out
}
