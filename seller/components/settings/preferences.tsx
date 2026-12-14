"use client"
import * as React from "react"
import { LogOut } from "@ciuna/ui-web"
import { useSeller } from "@/lib/session"
import { useT } from "@/lib/i18n"
import { RegionLanguageRow } from "@/components/region-language"
import { SectionHeader } from "./section-header"

const row = "relative flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left outline-none hover:bg-plate-quiet focus-visible:bg-plate-quiet [&+*]:before:absolute [&+*]:before:left-[68px] [&+*]:before:right-0 [&+*]:before:top-0 [&+*]:before:h-px [&+*]:before:bg-hairline"

/** Region and language, and signing out. */
export function PreferencesSection() {
  const { t } = useT()
  const { signOut } = useSeller()
  return (
    <div className="w-full">
      <SectionHeader title={t("settings.preferences")} />
      <div className="overflow-hidden rounded-[20px] bg-white">
        <RegionLanguageRow className={row} />
        <button type="button" onClick={signOut} className={row}>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-plate-quiet"><LogOut className="size-5" aria-hidden /></span>
          <span className="text-base font-semibold leading-[22px]">{t("action.signOut")}</span>
        </button>
      </div>
    </div>
  )
}
