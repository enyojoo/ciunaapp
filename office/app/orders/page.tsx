"use client"

import { t } from "@/lib/i18n"
import { useCallback, useEffect, useMemo, useState } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Skeleton } from "@/components/ui/skeleton"
import { Inbox } from "lucide-react"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { formatDateTime } from "@/components/merchants/merchant-lib"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { officeFetch } from "@/lib/api-client"
import Link from "next/link"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { BLOCK, Fact, Group, TitleWithStatus } from "@/components/merchants/record-ui"
import { pill, words } from "@/components/marketplace/order-summary"

type AssistantRequest = {
  id: string
  status?: string
  created_at?: string
  summary?: string
  user_id?: string
}

type ExpertBooking = {
  id: string
  status?: string
  created_at?: string
  expert_profile_id?: string
  user_id?: string
  message?: string | null
}

type InboundRow =
  | { kind: "assistant"; service_line: "assistant"; id: string; created_at: string; status: string; title: string; user_id?: string }
  | { kind: "expert_booking"; service_line: "experts"; id: string; created_at: string; status: string; title: string; user_id?: string }

const toneOf = (s: string) => (["completed", "confirmed", "resolved"].includes(s) ? "success" : ["cancelled", "rejected"].includes(s) ? "destructive" : ["pending", "new", "open", "submitted", "in_review"].includes(s) ? "warning" : "neutral")
const statusPill = (s: string) => <span className={pill(toneOf(s))}>{words(s)}</span>

export default function OfficeOrdersPage() {
  const [assistant, setAssistant] = useState<AssistantRequest[]>([])
  const [bookings, setBookings] = useState<ExpertBooking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<"all" | "assistant" | "experts">("all")
  const [openRow, setOpenRow] = useState<InboundRow | null>(null)
  const shown = useLastValue(openRow)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [ra, rb] = await Promise.all([
        officeFetch("/api/admin/assistant/requests"),
        officeFetch("/api/admin/expert/bookings"),
      ])
      if (!ra.ok || !rb.ok) setError(t("Could not load the full queue."))
      const ja = ra.ok ? await ra.json() : { requests: [] }
      const jb = rb.ok ? await rb.json() : { bookings: [] }
      setAssistant(ja.requests || [])
      setBookings(jb.bookings || [])
    } catch {
      setError(t("Could not load the queue."))
      setAssistant([])
      setBookings([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const rows = useMemo(() => {
    const out: InboundRow[] = []
    for (const r of assistant) {
      out.push({
        kind: "assistant",
        service_line: "assistant",
        id: r.id,
        created_at: r.created_at || "",
        status: r.status || "—",
        title: r.summary || t("Assistant request"),
        user_id: r.user_id,
      })
    }
    for (const b of bookings) {
      out.push({
        kind: "expert_booking",
        service_line: "experts",
        id: b.id,
        created_at: b.created_at || "",
        status: b.status || "—",
        title: b.message?.trim() ? t("Booking · {message}", { message: `${b.message.slice(0, 60)}${b.message.length > 60 ? "…" : ""}` }) : t("Expert booking"),
        user_id: b.user_id,
      })
    }
    out.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    return out
  }, [assistant, bookings])

  const filtered = useMemo(() => {
    if (filter === "all") return rows
    if (filter === "assistant") return rows.filter((r) => r.kind === "assistant")
    return rows.filter((r) => r.kind === "expert_booking")
  }, [rows, filter])

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title={t("Orders")}
          actions={<Button variant="outline" onClick={() => void load()} disabled={loading}>{t("Refresh")}</Button>}
        />

        <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
          <TabsList aria-label={t("Service line")}>
            <TabsTrigger value="all">{t("All")}</TabsTrigger>
            <TabsTrigger value="assistant">{t("Assistant")}</TabsTrigger>
            <TabsTrigger value="experts">{t("Experts")}</TabsTrigger>
          </TabsList>
        </Tabs>

        <p className="text-sm text-muted-foreground">{t("Assistant requests and expert bookings in one queue, newest first.")}</p>

        {error ? (
          <p className="flex flex-wrap items-center gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void load()}>{t("Retry")}</Button>
          </p>
        ) : null}

        <Card className="gap-0 overflow-hidden py-0">
          {loading ? (
            <div className="space-y-3 p-4" aria-busy="true" aria-label={t("Loading the queue")}>
              {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-8 w-full" />)}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title={error ? t("Nothing to show") : t("No items yet")}
              hint={error ? t("Retry to load the queue again.") : t("New Assistant requests and expert bookings appear here.")}
            />
          ) : (
            <Table columns="orders" exportable>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-52">{t("Summary")}</TableHead>
                  <TableHead>{t("Type")}</TableHead>
                  <TableHead>{t("Service line")}</TableHead>
                  <TableHead>{t("Created")}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r) => (
                  <RecordRow key={`${r.kind}-${r.id}`} data-state={openRow?.id === r.id ? "selected" : undefined} onOpen={() => setOpenRow(r)}>
                    <TableCell className="max-w-md min-w-0 break-words font-medium" title={r.title}>{r.title}</TableCell>
                    <TableCell>{words(r.kind)}</TableCell>
                    <TableCell className="capitalize">{t(`${r.service_line}##hub`)}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(r.created_at)}</TableCell>
                    <TableCell>{statusPill(r.status)}</TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>
      <Sheet
        open={Boolean(openRow)}
        onOpenChange={(o) => { if (!o) setOpenRow(null) }}
        title={shown ? <TitleWithStatus title={shown.kind === "assistant" ? t("Assistant request") : t("Expert booking")} status={statusPill(shown.status)} /> : t("Request")}
        description={shown ? formatDateTime(shown.created_at) : undefined}
        footer={shown ? (
          <Button asChild variant="outline" className={BLOCK}>
            <Link href={shown.kind === "assistant" ? "/assistant" : "/bookings"}>{shown.kind === "assistant" ? t("Open in Assistant") : t("Open in Bookings")}</Link>
          </Button>
        ) : null}
      >
        {shown && (
          <div className="space-y-4">
            <Group>
              <Fact label={t("Service line")}><span className="capitalize">{t(`${shown.service_line}##hub`)}</span></Fact>
              <Fact label={t("User")}><span className="break-all font-mono text-xs">{shown.user_id || "-"}</span></Fact>
              <Fact label={t("ID")}><span className="break-all font-mono text-xs">{shown.id}</span></Fact>
            </Group>
            <Group title={t("Summary")}><p className="whitespace-pre-wrap py-2 text-sm">{shown.title}</p></Group>
          </div>
        )}
      </Sheet>
    </OfficeDashboardLayout>
  )
}
