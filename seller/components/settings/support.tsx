"use client"
import * as React from "react"
import Link from "next/link"
import { MessageSquare, Plus, Skeleton, Tabs, EmptyState,  Banner, Button, buttonVariants, cn } from "@ciuna/ui-web"
import { api } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { useT } from "@/lib/i18n"
import { BackLink, Group, ListRow } from "@/components/money/ui"
import { SupportStatusBadge, formatDay, type SupportRequest } from "@/components/support/parts"
import { SectionHeader } from "@/components/settings/section-header"

type Filter = "all" | "open" | "resolved"

/** Help and support: the person's requests, newest activity first, with an unread dot. Same API as the Ciuna app. */
export function SupportSection() {
  const { t, locale } = useT()
  const [filter, setFilter] = React.useState<Filter>("all")
  const list = useQuery<SupportRequest[]>("support:requests", async () => (await api<{ requests: SupportRequest[] }>("/api/support/requests", { merchantId: null })).requests, { refreshMs: 30_000 })
  const rows = (list.data ?? []).filter((r) => filter === "all" || (filter === "resolved" ? r.status === "resolved" : r.status !== "resolved"))

  const newButton = <Link href="/support/new" className={cn(buttonVariants({ size: "default" }))}><Plus aria-hidden />{t("support.req.newRequest")}</Link>

  return (
    <div className="w-full">
      <SectionHeader back={<BackLink href="/settings" label={t("action.back")} />} title={t("support.title")} description={t("support.lead")} />
      <div className="space-y-4">
        {newButton}
        <Tabs<Filter> value={filter} onChange={setFilter} items={[{ value: "all", label: t("support.req.all") }, { value: "open", label: t("support.req.open") }, { value: "resolved", label: t("support.req.resolved") }]} />
        {list.loading && !list.data ? (
          <div className="space-y-2.5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[88px] rounded-[20px]" />)}</div>
        ) : list.error && !list.data ? (
          <Banner tone="destructive" title={t("support.req.loadFailed")} action={<Button variant="secondary" size="sm" onClick={() => void list.reload()}>{t("action.retry")}</Button>} />
        ) : rows.length === 0 ? (
          <div className="rounded-[20px] bg-white"><EmptyState icon={<MessageSquare aria-hidden />} title={t("support.req.empty")} description={t("support.req.emptyBody")} /></div>
        ) : (
          <Group>
            {rows.map((r) => (
              <ListRow
                key={r.id}
                href={`/support/${r.id}`}
                title={<span className="line-clamp-2">{r.subject}</span>}
                meta={<><span className="block truncate">{r.last_message_preview ?? ""}</span><span className="mt-1.5 flex items-center gap-2"><SupportStatusBadge status={r.status} /><span>{r.public_id} · {formatDay(r.last_message_at, locale)}</span></span></>}
                trail={r.customer_unread > 0 ? <span role="img" aria-label={t("support.req.unreadDot")} className="size-2.5 shrink-0 rounded-full bg-primary" /> : undefined}
                chevron
                className="py-3"
              />
            ))}
          </Group>
        )}
      </div>
    </div>
  )
}
