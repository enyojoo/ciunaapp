import { useMemo } from "react"
import { useTranslation } from "react-i18next"

type Named = { name_translations?: Record<string, string> | null }

/** A store or expert name in the reader's language, when the seller has given one. */
export function useLocalizedNames<T extends Named>(rows: T[], field: "name" | "display_name"): T[]
export function useLocalizedNames<T extends Named>(rows: T[] | undefined, field: "name" | "display_name"): T[] | undefined
export function useLocalizedNames<T extends Named>(rows: T[] | undefined, field: "name" | "display_name"): T[] | undefined {
  const { i18n } = useTranslation()
  const lang = i18n.language?.split("-")[0] ?? "en"
  return useMemo(() => rows?.map((row) => (row.name_translations?.[lang] ? { ...row, [field]: row.name_translations[lang] } : row)), [rows, field, lang])
}
