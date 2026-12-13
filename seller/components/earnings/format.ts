import * as React from "react"
import { useT } from "@/lib/i18n"

/** Locale-aware short date, e.g. "16 Oct 2026". Empty for missing values. */
export function useDate() {
  const { locale } = useT()
  return React.useCallback((value: string | null | undefined) => {
    if (!value) return ""
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) return ""
    return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(d)
  }, [locale])
}

export const PAYOUT_STATUS_KEY: Record<string, string> = { requested: "earnings.payout.status.requested", approved: "earnings.payout.status.approved", paid: "earnings.payout.status.paid", rejected: "earnings.payout.status.rejected", cancelled: "earnings.payout.status.cancelled" }
// "requested" is not in the shared tone map, so map it onto the amber word.
export const PAYOUT_STATUS_TONE_WORD: Record<string, string> = { requested: "pending", approved: "pending", paid: "paid", rejected: "rejected", cancelled: "cancelled" }
export const EARNING_STATUS_TONE_WORD: Record<string, string> = { pending: "pending", available: "completed", reversed: "cancelled" }

/** Locale-aware date and time with the zone label, e.g. "16 Oct 2026, 15:04 GMT+3". */
export function useDateTime() {
  const { locale } = useT()
  return React.useCallback((value: string | null | undefined) => {
    if (!value) return ""
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) return ""
    return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(d)
  }, [locale])
}

/** Short date for statement rows, "Dec 12"; the year is added only when it is not this year. */
export function useDay() {
  const { locale } = useT()
  return React.useCallback((value: string | null | undefined) => {
    if (!value) return ""
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) return ""
    const sameYear = d.getFullYear() === new Date().getFullYear()
    return new Intl.DateTimeFormat(locale, sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" }).format(d)
  }, [locale])
}

/** Month name for the statement period, "December"; the year is added when it is not this year. */
export function useMonthName() {
  const { locale } = useT()
  return React.useCallback((year: number, month: number) => {
    const d = new Date(year, month, 1)
    const sameYear = year === new Date().getFullYear()
    const s = new Intl.DateTimeFormat(locale, sameYear ? { month: "long" } : { month: "long", year: "numeric" }).format(d)
    return s.charAt(0).toLocaleUpperCase(locale) + s.slice(1)
  }, [locale])
}
