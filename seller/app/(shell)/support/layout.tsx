"use client"
import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Plus } from "@ciuna/ui-web"
import { Button, PageHeader, cn } from "@ciuna/ui-web"
import { useFillHeight } from "@/hooks/use-fill-height"
import { useT } from "@/lib/i18n"
import { RequestList } from "@/components/support/request-list"

/** Help and support, laid out like Messages: your requests on the left, the open request (or a new one) on the right. Phones: the list, then a full-screen request. */
export default function SupportLayout({ children }: { children: React.ReactNode }) {
  const { t } = useT()
  const pathname = usePathname()
  const match = pathname.match(/^\/support\/([^/]+)/)
  const selected = match ? decodeURIComponent(match[1]) : null
  const { ref, style } = useFillHeight()
  return (
    <div ref={ref} style={style} className="flex flex-col md:-mb-4">
      <div className={cn("shrink-0", selected && "max-md:hidden")}>
        <PageHeader
          title={t("support.title")}
          description={t("support.lead")}
          action={<Button asChild><Link href="/support/new"><Plus aria-hidden />{t("support.req.newRequest")}</Link></Button>}
        />
      </div>
      <div className="md:grid md:min-h-0 md:flex-1 md:grid-cols-[minmax(250px,300px)_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] md:gap-4 lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)] lg:gap-6">
        <aside aria-label={t("support.title")} className={cn("md:h-full md:overflow-y-auto md:pr-1", selected && "max-md:hidden")}>
          <RequestList selectedId={selected} />
        </aside>
        <section className={cn("min-w-0 md:h-full", !selected && "max-md:hidden")}>{children}</section>
      </div>
    </div>
  )
}
