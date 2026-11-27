import { roundMoney } from "@/utils/currency"
import { usdtForLocalPayout } from "./rub-local-send-legs"

/**
 * A payment to a Bitbanker QR is always honoured, even if the transfer was closed or the rate guarantee ran out: the QR cannot
 * be cancelled at Bitbanker and a refund would only add market risk. What changes is the amount the recipient gets, which is
 * settled on the USDT that actually arrived.
 *  - Paid inside the rate guarantee: the quoted amount is paid whatever the market did (Ciuna's side of the guarantee).
 *  - Paid after it: the quoted amount is paid if the USDT that arrived still covers it (within a small tolerance that Ciuna
 *    absorbs); otherwise the recipient gets what the USDT that arrived buys at the desk rate. Never more USDT out than in.
 */
export const SETTLE_ABSORB_PCT = 0.005
/** Webhooks and polling arrive a little after the payment itself. */
export const RATE_LOCK_GRACE_MS = 30_000

export type Settlement = {
  receiveAmount: number
  repriced: boolean
  requiredUsdt: number
  receivedUsdt: number
  /** Inside the guarantee but short of USDT: Ciuna absorbs it, Office is told. */
  absorbedShortfallUsdt: number
}

export function settleOnReceivedUsdt(input: { originalReceive: number; deskLocalPerUsdt: number; receivedUsdt: number; withinRateLock: boolean }): Settlement {
  const { originalReceive, deskLocalPerUsdt, receivedUsdt, withinRateLock } = input
  const requiredUsdt = usdtForLocalPayout(originalReceive, deskLocalPerUsdt)
  const short = requiredUsdt - receivedUsdt
  const base = { requiredUsdt, receivedUsdt }
  if (short <= 0) return { ...base, receiveAmount: originalReceive, repriced: false, absorbedShortfallUsdt: 0 }
  if (withinRateLock) return { ...base, receiveAmount: originalReceive, repriced: false, absorbedShortfallUsdt: roundMoney(short) }
  if (short <= requiredUsdt * SETTLE_ABSORB_PCT) return { ...base, receiveAmount: originalReceive, repriced: false, absorbedShortfallUsdt: roundMoney(short) }
  // Round down: never pay out more than the USDT that arrived buys.
  const receiveAmount = Math.floor(receivedUsdt * deskLocalPerUsdt * 100) / 100
  return { ...base, receiveAmount, repriced: true, absorbedShortfallUsdt: 0 }
}
