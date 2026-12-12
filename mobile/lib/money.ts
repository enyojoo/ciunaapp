import i18n from "@/lib/i18n"

export function hubProductListPrice(p: {
  list_price?: number | null
  fixed_amount?: number | null
}): number | null {
  const lp = p.list_price
  if (lp != null && Number.isFinite(Number(lp)) && Number(lp) > 0) return Number(lp)
  const fa = p.fixed_amount
  if (fa != null && Number.isFinite(Number(fa)) && Number(fa) > 0) return Number(fa)
  return null
}

export function hubProductSalePrice(p: { sale_price?: number | null }): number | null {
  const sp = p.sale_price
  if (sp != null && Number.isFinite(Number(sp)) && Number(sp) > 0) return Number(sp)
  return null
}

export function hubProductEffectivePrice(p: {
  list_price?: number | null
  sale_price?: number | null
  fixed_amount?: number | null
}): number {
  const list = hubProductListPrice(p) ?? 0
  const sale = hubProductSalePrice(p)
  if (sale != null) return sale
  return list
}

export function hubProductShowListStrike(p: {
  list_price?: number | null
  sale_price?: number | null
  fixed_amount?: number | null
}): boolean {
  const list = hubProductListPrice(p)
  const sale = hubProductSalePrice(p)
  return list != null && sale != null && sale > 0 && sale !== list
}

export function roundMoney(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

/** Same corridor symbols as web (`formatCurrencySymbolOnly`). Hermes often prints RUB instead of ₽. */
const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$",
  EUR: "€",
  GBP: "£",
  RUB: "₽",
  NGN: "₦",
}

export function getCurrencyNarrowSymbol(currencyCode: string | null | undefined): string {
  const code = String(currencyCode || "").trim().toUpperCase()
  if (!code) return ""
  if (CURRENCY_SYMBOLS[code]) return CURRENCY_SYMBOLS[code]
  try {
    const part = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
    })
      .formatToParts(0)
      .find((p) => p.type === "currency")
    return part?.value || code
  } catch {
    return code
  }
}

/** Languages that put the number first and the symbol after it (`12 500 ₽`); every other language keeps `₽12,500`. */
const SYMBOL_AFTER_LANGS = new Set(["ru", "kk", "uz", "fr"])

function activeMoneyLang(): string {
  return String(i18n?.language || "en").split("-")[0].toLowerCase()
}

/** Groups digits with a narrow no-break space and uses a decimal comma, without relying on Intl locale data. */
function formatNumberAfterStyle(rounded: number): string {
  const [whole, dec] = Math.abs(rounded).toFixed(2).split(".")
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f")
  return `${rounded < 0 ? "-" : ""}${grouped},${dec}`
}

/**
 * Money in the reader's language: `₽12,500.00` in English, `12 500,00 ₽` in Russian, Kazakh, Uzbek and French. Pass
 * `lang` to force one (receipts, documents); otherwise the app language is used.
 */
export function formatMoney(amount: number | null | undefined, currency?: string | null, lang?: string): string {
  if (amount == null || !Number.isFinite(Number(amount))) return "—"
  const rounded = roundMoney(Number(amount))
  const cur = String(currency || "").trim().toUpperCase()
  const after = SYMBOL_AFTER_LANGS.has((lang || activeMoneyLang()).toLowerCase())
  const num = after
    ? formatNumberAfterStyle(rounded)
    : rounded.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
  if (!cur) return num
  const symbol = getCurrencyNarrowSymbol(cur)
  if (after) return `${num}\u00a0${symbol}`
  return `${symbol === cur ? `${cur} ` : symbol}${num}`
}

/** Catalog card amount: drop trailing .00 like web. */
export function formatCardPrice(amount: number | null | undefined, currency?: string | null, lang?: string): string {
  return formatMoney(amount, currency, lang).replace(/([.,])00(?!\d)/, "")
}
