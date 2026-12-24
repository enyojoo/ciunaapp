/**
 * Ciuna money format (design-system/README.md, "Money has one format"):
 * true minus, no `.00` on whole amounts unless `breakdown`. English and most languages read `₽12,500.50`;
 * Russian, Kazakh, Uzbek and French read `12 500,50 ₽` (the same rule as the customer app).
 * Currencies without a minor unit never show decimals. XOF/XAF render as `CFA 250,000`.
 */
const SYMBOLS: Record<string, string> = {
  USD: "$", CAD: "$", EUR: "€", GBP: "£", RUB: "₽", NGN: "₦", GHS: "₵", KES: "KSh", RWF: "R₣", ZAR: "R",
  CNY: "¥", JPY: "¥", BRL: "R$", MXN: "$", ARS: "$", COP: "$", CLP: "$", INR: "₹", TRY: "₺", UAH: "₴",
  KZT: "₸", UZS: "soʻm ", EGP: "E£", MAD: "MAD ", TZS: "TSh", UGX: "USh", XOF: "CFA ", XAF: "CFA ",
}

const NO_MINOR = new Set(["XOF", "XAF", "RWF", "UGX", "JPY", "CLP", "KRW", "VND"])

export function currencySymbol(code: string | null | undefined): string {
  const c = String(code || "").trim().toUpperCase()
  if (!c) return ""
  return SYMBOLS[c] ?? `${c} `
}

const SYMBOL_AFTER = new Set(["ru", "kk", "uz", "fr"])
let moneyLanguage = "en"

/** Seller and Office call this when their language changes, so every amount follows it. */
export function setMoneyLanguage(language: string): void {
  moneyLanguage = language.split("-")[0]!.toLowerCase()
}

export interface FormatMoneyOptions {
  /** Show cents even when whole (review rows, receipts, statements, anything that must add up). */
  breakdown?: boolean
  /** Prefix `+` for money in. */
  signed?: boolean
}

export function formatMoneyDisplay(amount: number | string | null | undefined, currency: string | null | undefined, opts: FormatMoneyOptions = {}): string {
  if (amount === null || amount === undefined || amount === "") return "—"
  const n = Number(amount)
  if (!Number.isFinite(n)) return "—"
  const code = String(currency || "").trim().toUpperCase()
  const noMinor = NO_MINOR.has(code)
  const rounded = noMinor ? Math.round(n) : Math.round((n + Number.EPSILON) * 100) / 100
  const abs = Math.abs(rounded)
  const whole = Number.isInteger(abs)
  const digits = noMinor ? 0 : whole && !opts.breakdown ? 0 : 2
  const body = abs.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })
  const sign = rounded < 0 ? "−" : opts.signed && rounded > 0 ? "+" : ""
  if (SYMBOL_AFTER.has(moneyLanguage)) {
    // Grouped by hand: not every browser carries the locale data for a narrow no-break space.
    const [units, cents] = body.replace(/,/g, "").split(".")
    const number = `${units!.replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f")}${cents ? `,${cents}` : ""}`
    return code ? `${sign}${number}\u00a0${currencySymbol(code).trim()}` : `${sign}${number}`
  }
  return `${sign}${currencySymbol(code)}${body}`
}
