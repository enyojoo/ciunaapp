/** ISO 3166-1 alpha-2 (or "EU") of the flag shown for a currency. Same table as the app (mobile/lib/currency-flag-country.ts). */
export const CURRENCY_FLAG_COUNTRY: Record<string, string> = {
  EUR: "EU", USD: "US", GBP: "GB", RUB: "RU", NGN: "NG", BWP: "BW", KES: "KE", GHS: "GH", ZAR: "ZA", INR: "IN", PKR: "PK", BDT: "BD", PHP: "PH",
  IDR: "ID", MYR: "MY", SGD: "SG", THB: "TH", VND: "VN", CNY: "CN", JPY: "JP", KRW: "KR", BRL: "BR", MXN: "MX", ARS: "AR", COP: "CO", PEN: "PE",
  CAD: "CA", AUD: "AU", NZD: "NZ", CHF: "CH", TRY: "TR", UAH: "UA", PLN: "PL", CZK: "CZ", SEK: "SE", NOK: "NO", DKK: "DK", AED: "AE", SAR: "SA",
  EGP: "EG", MAD: "MA", TZS: "TZ", UGX: "UG", RWF: "RW", XOF: "SN", XAF: "CM",
}

export function flagCountryForCurrency(code: string | null | undefined): string | null {
  const c = String(code || "").trim().toUpperCase()
  return (c && CURRENCY_FLAG_COUNTRY[c]) || null
}

/** A currency's name in the viewer's language ("RUB" -> "Russian ruble"), falling back to the code. */
export function currencyName(code: string, locale: string): string {
  try {
    const n = new Intl.DisplayNames([locale], { type: "currency" }).of(code)
    return n ? n.charAt(0).toUpperCase() + n.slice(1) : code
  } catch { return code }
}
