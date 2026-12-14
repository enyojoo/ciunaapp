"use client"
import * as React from "react"
import { usePathname } from "next/navigation"
import { PageHeader, cn } from "@ciuna/ui-web"
import { RequirePermission } from "@/components/no-access"
import { ThreadList } from "@/components/messages/thread-list"
import { useT } from "@/lib/i18n"
import { useFillHeight } from "@/hooks/use-fill-height"

/** One route tree, two presentations. Phones: the list page, then a thread page. From 1024px: list on the left, the open thread on the right, same URLs so alert links still land on the right thread. */
export default function MessagesLayout({ children }: { children: React.ReactNode }) {
  const { t } = useT()
  const pathname = usePathname()
  const match = pathname.match(/^\/messages\/([^/]+)/)
  const selected = match ? decodeURIComponent(match[1]) : null
  return (
    <RequirePermission permission="messages" titleKey="messages.noAccess.title" bodyKey="messages.noAccess.body">
      <Frame selected={selected}>{children}</Frame>
    </RequirePermission>
  )
}

/** From 768px the whole messages area is exactly the window: the list and the open conversation scroll inside their own panes. */
function Frame({ selected, children }: { selected: string | null; children: React.ReactNode }) {
  const { t } = useT()
  const { ref, style } = useFillHeight()
  return (
    <div ref={ref} style={style} className="flex flex-col md:-mb-4">
      <div className={cn("shrink-0", selected && "max-md:hidden")}>
        <PageHeader title={t("messages.title")} />
      </div>
      <div className="md:min-h-0 md:flex-1 md:grid md:grid-cols-[minmax(250px,300px)_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] md:gap-4 lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)] lg:gap-6">
        <aside aria-label={t("messages.title")} className={cn("md:h-full md:overflow-y-auto md:pr-1", selected && "max-md:hidden")}>
          <ThreadList selectedId={selected} />
        </aside>
        <section className={cn("min-w-0 md:h-full", !selected && "max-md:hidden")}>{children}</section>
      </div>
    </div>
  )
}
