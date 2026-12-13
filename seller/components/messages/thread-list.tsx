"use client"
import * as React from "react"
import { Clock, MessageSquare } from "@ciuna/ui-web"
import { Banner, Button, EmptyState, Skeleton, Tabs } from "@ciuna/ui-web"
import { api } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { useErrorText, useT } from "@/lib/i18n"
import { Group } from "@/components/expert/ds"
import { ThreadRow } from "./thread-row"
import type { Thread } from "./format"

interface ListResponse { threads: Thread[]; unread: number }
type Filter = "all" | "unread"

/** Thread list with its loading, error and empty states. Used as the list page on phones and the left pane of the desktop split view. */
export function ThreadList({ selectedId }: { selectedId?: string | null }) {
  const { t } = useT()
  const errText = useErrorText()
  const [filter, setFilter] = React.useState<Filter>("all")
  const { data, error, loading, reload } = useQuery<ListResponse>("messages:list", () => api<ListResponse>("/api/merchant/messages"), { refreshMs: 30_000 })
  const unread = data?.unread ?? 0

  React.useEffect(() => {
    const base = t("messages.title")
    document.title = unread ? `(${unread}) ${base}` : base
    return () => { document.title = base }
  }, [unread, t])

  // Unread conversations first, newest first inside each half.
  const threads = React.useMemo(() => {
    const all = [...(data?.threads ?? [])].sort((a, b) => (b.unread ? 1 : 0) - (a.unread ? 1 : 0) || b.lastAt.localeCompare(a.lastAt))
    return filter === "unread" ? all.filter((x) => x.unread > 0) : all
  }, [data, filter])

  const retry = <Button size="sm" variant="secondary" onClick={() => void reload()}>{t("action.retry")}</Button>
  if (loading && !data) return <div className="space-y-3" aria-busy="true">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20" />)}</div>
  if (error && !data) return <Banner tone="destructive" title={errText(error.code)} action={retry} />
  if (data && data.threads.length === 0) return <EmptyState icon={<MessageSquare />} title={t("messages.empty.title")} description={t("messages.empty.body")} />
  return (
    <div className="space-y-3">
      {error ? <Banner tone="warning" title={errText(error.code)} action={retry} /> : null}
      <Tabs<Filter> value={filter} onChange={setFilter} items={[{ value: "all", label: t("messages.filter.all") }, { value: "unread", label: t("messages.filter.unread"), count: unread }]} />
      {threads.length === 0 ? <p className="rounded-[20px] bg-white px-4 py-6 text-center text-[15px] text-ink-2">{t("messages.filter.none")}</p> : (
        <Group>
          {threads.map((th) => <ThreadRow key={th.orderId} thread={th} selected={selectedId === th.orderId} />)}
        </Group>
      )}
      {unread > 0 ? (
        <div role="status" className="flex items-center gap-2.5 rounded-[14px] bg-warning-surface px-4 py-2.5 text-[13px] font-semibold text-warning-text">
          <Clock className="size-4 flex-none" aria-hidden />
          {t("messages.nudge")}
        </div>
      ) : null}
    </div>
  )
}
