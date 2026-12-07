/**
 * Why a Bitbanker identity check was not accepted, as plain keys the app translates. The partner record may carry an `errors`
 * list (for example PassportFailed, PhoneNumberFailed, PassportAlreadyUsed, INNFailed); the provider's own text never reaches
 * the customer. Unknown codes become "other", so a new provider code still shows a generic "start again" message.
 */
export type KycReason = "passport" | "phone" | "passport_used" | "tax_id" | "other"

const MAP: [RegExp, KycReason][] = [
  [/alreadyused|already_used/i, "passport_used"],
  [/passport/i, "passport"],
  [/phone/i, "phone"],
  [/inn|tax/i, "tax_id"],
]

export function kycReasonsFrom(snapshot: unknown): KycReason[] {
  const root = (snapshot ?? {}) as Record<string, any>
  const raw = root.errors ?? root.data?.errors
  if (!Array.isArray(raw)) return []
  const out = new Set<KycReason>()
  for (const item of raw) {
    const code = typeof item === "string" ? item : String(item?.code ?? item?.type ?? item?.message ?? "")
    if (!code) continue
    out.add(MAP.find(([re]) => re.test(code))?.[1] ?? "other")
  }
  return [...out]
}
