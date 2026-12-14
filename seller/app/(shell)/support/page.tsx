"use client"
import Link from "next/link"
import { HelpCircle } from "@ciuna/ui-web"
import { Button, EmptyState } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"

/** The list lives in the layout. On wide screens this is the right pane before a request is chosen. */
export default function SupportIndexPage() {
  const { t } = useT()
  return (
    <div className="rounded-[20px] bg-white md:flex md:h-full md:items-center md:justify-center">
      <EmptyState icon={<HelpCircle />} title={t("support.pick.title")} description={t("support.pick.body")} action={<Button asChild><Link href="/support/new">{t("support.req.newRequest")}</Link></Button>} />
    </div>
  )
}
