/**
 * What a country brings (design card Regions). Russia is the only live pack; screens read it instead of hardcoding
 * "+7". A region chip only makes sense once a second pack is live.
 */
export const REGION_PACKS = {
  RU: {
    code: "RU",
    currency: "RUB",
    timeZone: "Europe/Moscow",
    phone: { dial: "+7", digits: 10, trunk: "8", example: "+7 912 345-67-89" },
    serviceLines: ["food", "mart", "send", "experts"],
    languages: ["ru", "en"],
    address: { fields: ["street", "flat", "city"] },
    payIn: ["sbp", "card", "bank_transfer"],
    documents: ["passport", "residence_permit", "migration_card"],
  },
} as const

export const DEFAULT_REGION = REGION_PACKS.RU

export type RegionCode = keyof typeof REGION_PACKS
/** Countries a customer can choose. The region chip shows only when there is more than one. */
export const LIVE_REGIONS = Object.keys(REGION_PACKS) as RegionCode[]

/**
 * Groups a Russian number as it is typed: "+7 912 345-67-89". Separators are only added before a digit that exists, so
 * deleting works. Numbers from anywhere else (and anything unexpected) are returned exactly as typed.
 */
export function formatPhone(input: string): string {
  const { dial, digits, trunk } = DEFAULT_REGION.phone
  const raw = input.trimStart()
  if (!/^[+0-9 ()-]*$/.test(raw)) return input
  const all = raw.replace(/\D/g, "")
  const national = raw.startsWith(dial) ? all.slice(1) : !raw.startsWith("+") && all.startsWith(trunk) && all.length > 1 ? all.slice(1) : null
  if (national === null || national.length > digits) return input
  if (!national) return raw
  const [a, b, c, d] = [national.slice(0, 3), national.slice(3, 6), national.slice(6, 8), national.slice(8, 10)]
  return `${dial} ${a}${b ? ` ${b}` : ""}${c ? `-${c}` : ""}${d ? `-${d}` : ""}`
}
