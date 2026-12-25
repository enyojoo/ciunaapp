import { formatCardPrice as formatMoney } from "@/lib/money"

type T = (key: string, opts?: Record<string, unknown>) => string
type Body = { errorCode?: string; details?: Record<string, number | string | undefined> } | null | undefined

/** A readable message for a limit error from Send (what is left, the most or the least), or null for any other error. */
export function limitMessage(body: Body, t: T, locale: string): string | null {
  const d = body?.details || {}
  const cur = String(d.currency || "")
  switch (body?.errorCode) {
    case "LIMIT_EXCEEDED":
      return t("limits.err_LIMIT_EXCEEDED", {
        remaining: formatMoney(Number(d.remaining) || 0, cur),
        date: d.resetsAt ? new Date(String(d.resetsAt)).toLocaleDateString(locale, { dateStyle: "medium" }) : "",
      })
    case "DAILY_LIMIT_EXCEEDED":
      return t("limits.err_DAILY_LIMIT_EXCEEDED", { remaining: formatMoney(Number(d.remaining) || 0, cur) })
    case "ABOVE_MAX_TRANSFER":
      return t("limits.err_ABOVE_MAX_TRANSFER", { max: formatMoney(Number(d.max) || 0, cur) })
    case "BELOW_MIN_TRANSFER":
      return t("limits.err_BELOW_MIN_TRANSFER", { min: formatMoney(Number(d.min) || 0, cur) })
    default:
      return null
  }
}

/** The same reason in a few words, for the one line in the Send amount card. "See limits" beside it has the rest. */
export function limitShortMessage(body: Body, t: T): string | null {
  const d = body?.details || {}
  const money = (v: unknown) => formatMoney(Number(v) || 0, String(d.currency || ""))
  switch (body?.errorCode) {
    case "LIMIT_EXCEEDED":
      return t("send.limitLeftMonth", { remaining: money(d.remaining), defaultValue: "{{remaining}} left this month" })
    case "DAILY_LIMIT_EXCEEDED":
      return t("send.limitLeftToday", { remaining: money(d.remaining), defaultValue: "{{remaining}} left today" })
    case "ABOVE_MAX_TRANSFER":
      return t("send.limitHintMax", { max: money(d.max), defaultValue: "Max {{max}} per transfer" })
    case "BELOW_MIN_TRANSFER":
      return t("send.limitHintMin", { min: money(d.min), defaultValue: "Min {{min}} per transfer" })
    default:
      return null
  }
}
