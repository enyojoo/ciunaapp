"use client"
import { ExternalLink, FileText } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { LEGAL_URLS } from "@/lib/legal-links"
import { BackLink, Group, IconTile } from "@/components/money/ui"
import { SectionHeader } from "@/components/settings/section-header"

/** Terms and Privacy: the hosted pages, linked out exactly as the Ciuna app does. */
export function LegalSection() {
  const { t } = useT()
  const link = (label: string, href: string) => (
    <a key={href} href={href} target="_blank" rel="noreferrer" className="relative flex min-h-14 w-full items-center gap-3 px-4 py-2.5 outline-none before:absolute before:left-[68px] before:right-0 before:top-0 before:h-px before:bg-hairline first:before:hidden hover:bg-plate-quiet/60 focus-visible:bg-plate-quiet/60">
      <IconTile><FileText aria-hidden /></IconTile>
      <span className="min-w-0 flex-1 text-base font-semibold leading-[22px] text-ink">{label}</span>
      <ExternalLink className="size-5 shrink-0 text-subtle" aria-hidden />
    </a>
  )
  return (
    <div className="w-full">
      <SectionHeader back={<BackLink href="/settings" label={t("action.back")} />} title={t("legal.title")} description={t("legal.lead")} />
      <Group>
        {link(t("legal.terms"), LEGAL_URLS.terms)}
        {link(t("legal.privacy"), LEGAL_URLS.privacy)}
      </Group>
    </div>
  )
}
