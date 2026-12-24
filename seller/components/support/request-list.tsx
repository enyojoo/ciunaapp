"use client"
import * as React from "react"
import { MessageSquare } from "@ciuna/ui-web"
import { Banner, Button, EmptyState, Skeleton, Tabs } from "@ciuna/ui-web"
import { api } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { useT } from "@/lib/i18n"
import { Group, ListRow } from "@/components/money/ui"
import { SupportStatusBadge, formatDay, type SupportRequest } from "./parts"

type Filter = "all" | "open" | "resolved"

/** The person's requests, newest activity first, with an unread dot. Same API as the Ciuna app. */
export function RequestList({ selectedId }: { selectedId?: string | null }) {
  const { t, locale } = useT()
  const [filter, setFilter] = React.useState<Filter>("all")
  const list = useQuery<SupportRequest[]>("support:requests", async () => (await api<{ requests: SupportRequest[] }>("/api/support/requests", { merchantId: null })).requests, { refreshMs: 30_000 })
  const rows = (list.data ?? []).filter((r) => filter === "all" || (filter === "resolved" ? r.status === "resolved" : r.status !== "resolved"))
  const open = (list.data ?? []).filter((r) => r.status !== "resolved").length

  if (list.loading && !list.data) return <div className="space-y-2.5" aria-busy="true">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[88px] rounded-[20px]" />)}</div>
  if (list.error && !list.data) return <Banner tone="destructive" title={t("support.req.loadFailed")} action={<Button variant="secondary" size="sm" onClick={() => void list.reload()}>{t("action.retry")}</Button>} />
  if (list.data && list.data.length === 0) return <div className="rounded-[20px] bg-white"><EmptyState icon={<MessageSquare aria-hidden />} title={t("support.req.empty")} description={t("support.req.emptyBody")} /></div>
  return (
    <div className="space-y-3">
      <Tabs<Filter> value={filter} onChange={setFilter} items={[{ value: "all", label: t("support.req.all") }, { value: "open", label: t("support.req.open"), count: open }, { value: "resolved", label: t("support.req.resolved") }]} />
      {rows.length === 0 ? <p className="rounded-[20px] bg-white px-4 py-6 text-center text-[15px] text-ink-2">{t("support.req.empty")}</p> : (
        <Group>
          {rows.map((r) => (
            <ListRow
              key={r.id}
              href={`/support/${r.id}`}
              className={r.id === selectedId ? "bg-plate-quiet py-3" : "py-3"}
              title={<span className={r.customer_unread > 0 ? "break-words font-bold" : "break-words"}>{r.subject}</span>}
              meta={<><span className="block min-w-0 break-words">{r.last_message_preview ?? ""}</span><span className="mt-1.5 flex items-center gap-2"><SupportStatusBadge status={r.status} /><span className="min-w-0 break-words">{r.public_id} · {formatDay(r.last_message_at, locale)}</span></span></>}
              trail={r.customer_unread > 0 ? <span role="img" aria-label={t("support.req.unreadDot")} className="size-2.5 shrink-0 rounded-full bg-primary" /> : undefined}
            />
          ))}
        </Group>
      )}
    </div>
  )
}
