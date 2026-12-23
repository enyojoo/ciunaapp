"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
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
import { DetailRow } from "@/components/finance/finance-ui"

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
      if (!ra.ok || !rb.ok) setError("Could not load the full queue.")
      const ja = ra.ok ? await ra.json() : { requests: [] }
      const jb = rb.ok ? await rb.json() : { bookings: [] }
      setAssistant(ja.requests || [])
      setBookings(jb.bookings || [])
    } catch {
      setError("Could not load the queue.")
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
        title: r.summary || "Assistant request",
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
        title: b.message?.trim() ? `Booking · ${b.message.slice(0, 60)}${b.message.length > 60 ? "…" : ""}` : "Expert booking",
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
          title="Orders"
          description="Assistant requests and expert bookings waiting in one queue, newest first."
          actions={<Button variant="outline" onClick={() => void load()} disabled={loading}>Refresh</Button>}
        />

        <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
          <TabsList aria-label="Service line">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="assistant">Assistant</TabsTrigger>
            <TabsTrigger value="experts">Experts</TabsTrigger>
          </TabsList>
        </Tabs>

        {error ? (
          <p className="flex flex-wrap items-center gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void load()}>Retry</Button>
          </p>
        ) : null}

        <Card className="gap-0 overflow-hidden py-0">
          <div className="border-b px-4 py-3">
            <h2 className="text-base font-semibold">Inbound queue</h2>
            <p className="text-sm text-muted-foreground">Everything customers sent to Assistant and Experts.</p>
          </div>
          {loading ? (
            <div className="space-y-3 p-4" aria-busy="true" aria-label="Loading the queue">
              {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-8 w-full" />)}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title={error ? "Nothing to show" : "No items yet"}
              hint={error ? "Retry to load the queue again." : "New Assistant requests and expert bookings appear here."}
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service line</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Summary</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r) => (
                  <RecordRow key={`${r.kind}-${r.id}`} onOpen={() => setOpenRow(r)}>
                    <TableCell>
                      <Badge variant="secondary" className="capitalize">{r.service_line}</Badge>
                    </TableCell>
                    <TableCell className="capitalize">{r.kind.replace("_", " ")}</TableCell>
                    <TableCell className="max-w-md truncate" title={r.title}>{r.title}</TableCell>
                    <TableCell className="capitalize">{r.status.replace(/_/g, " ")}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(r.created_at)}</TableCell>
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
        title={shown?.kind === "assistant" ? "Assistant request" : "Expert booking"}
        description={shown ? formatDateTime(shown.created_at) : undefined}
        footer={shown ? (
          <Button asChild variant="outline">
            <Link href={shown.kind === "assistant" ? "/assistant" : "/bookings"}>{shown.kind === "assistant" ? "Open in Assistant" : "Open in Bookings"}</Link>
          </Button>
        ) : null}
      >
        {shown && (
          <dl className="divide-y">
            <DetailRow label="Status"><span className="capitalize">{shown.status.replace(/_/g, " ")}</span></DetailRow>
            <DetailRow label="Service line"><span className="capitalize">{shown.service_line}</span></DetailRow>
            <DetailRow label="Summary"><span className="whitespace-pre-wrap">{shown.title}</span></DetailRow>
            <DetailRow label="User"><span className="break-all font-mono text-xs">{shown.user_id || "-"}</span></DetailRow>
            <DetailRow label="ID"><span className="break-all font-mono text-xs">{shown.id}</span></DetailRow>
          </dl>
        )}
      </Sheet>
    </OfficeDashboardLayout>
  )
}
