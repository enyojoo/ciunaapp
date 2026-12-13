"use client"
import * as React from "react"
import { BrandLogo } from "@ciuna/shared"
import { useT } from "@/lib/i18n"
import { LanguageButton } from "@/components/region-language"
import { BackButton, Heading } from "@/components/flow/parts"

/**
 * SellerAuth: logo (or back), 28px title with a quiet line, the form, then a bar at the foot with a note and one action.
 * Phones pin the bar to the bottom; from 768px the page is a centred 440px plate with no header and the bar sits under the form.
 */
export function AuthShell({ title, subtitle, children, bar, back }: { title: string; subtitle?: React.ReactNode; children: React.ReactNode; bar?: React.ReactNode; back?: string }) {
  const { t } = useT()
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-4 pb-44 pt-10 md:justify-center md:pb-10 md:pt-10">
      <div className="md:rounded-[20px] md:bg-white md:p-8">
        <div className="mb-6 flex items-center justify-between gap-3">
          {back ? <BackButton href={back} label={t("action.back")} /> : <BrandLogo size="lg" />}
          <LanguageButton />
        </div>
        <Heading title={title} subtitle={subtitle} />
        <div className="mt-5">{children}</div>
      </div>
      {bar}
    </main>
  )
}
