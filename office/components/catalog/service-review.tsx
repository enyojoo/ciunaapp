"use client"

import { useCallback, useEffect, useState } from "react"
import { CheckCircle2, PackageSearch } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { EmptyState } from "@/components/office/empty-state"
import { MerchantStatusBadge } from "@/components/merchants/merchant-status-badge"
import { RelativeAge } from "@/components/merchants/relative-age"
import { api, jsonBody } from "@/components/merchants/merchant-lib"
import { formatMoney } from "@/components/finance/finance-lib"
import { DecisionFields, useReasons } from "@/components/catalog/decision-fields"
import { BLOCK, DANGER_QUIET, Fact, Group, TitleWithStatus } from "@/components/merchants/record-ui"
import { cn } from "@/lib/utils"
import { refreshQueues } from "@/lib/office-queues"

const PAGE = 50
const TABS = [
  { value: "pending", label: "Needs review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All" },
]

interface Service {
  id: string
  title: string
  short_description: string | null
  pricing_type: string | null
  hourly_rate: number | null
  hourly_currency: string | null
  fixed_amount: number | null
  fixed_currency: string | null
  package_label: string | null
  fulfillment_type: string | null
  default_duration_minutes: number | null
  is_published: boolean
  review_status: "approved" | "pending" | "rejected"
  review_note: string | null
  updated_at: string
  expert: { display_name: string; slug: string; is_published: boolean } | null
}

const priceOf = (s: Service) =>
  s.fixed_amount != null ? formatMoney(s.fixed_amount, s.fixed_currency)
  : s.hourly_rate != null ? `${formatMoney(s.hourly_rate, s.hourly_currency)} / hour`
  : "On request"
const statusOf = (s: Service) => (s.review_status === "pending" ? "in_review" : s.review_status === "rejected" ? "rejected" : "live")
const expertOf = (s: Service) => s.expert?.display_name || "Expert"

/** Expert services waiting for review, and the approved and rejected ones (to take down or restore). */
export function ServiceReview({ canReview }: { canReview: boolean }) {
  const [tab, setTab] = useState("pending")
  const [offset, setOffset] = useState(0)
  const [rows, setRows] = useState<Service[] | null>(null)
  const [total, setTotal] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const open = rows?.find((r) => r.id === openId) ?? null
  const shown = useLastValue(open)

  const load = useCallback(async () => {
    setError(null)
    const r = await api<{ services: Service[]; total: number }>(`/api/admin/listings/services?tab=${tab}&limit=${PAGE}&offset=${offset}`)
    if (r.ok) { setRows(r.data.services || []); setTotal(Number(r.data.total) || 0) }
    else { setRows([]); setTotal(0); setError(r.error) }
  }, [tab, offset])
  useEffect(() => { void load() }, [load])

  const { reasons, key, setKey, message, setMessage, ready, reset } = useReasons(!!openId)
  const [busy, setBusy] = useState(false)
  const [decideError, setDecideError] = useState<string | null>(null)

  const decide = async (action: "approve" | "reject") => {
    if (!open) return
    setBusy(true); setDecideError(null)
    const r = await api(`/api/admin/listings/services/${open.id}/decision`, jsonBody("POST", action === "approve" ? { action } : { action, template_key: key, message: message.trim() }))
    setBusy(false)
    if (!r.ok) { setDecideError(r.error); void load(); return }
    setOpenId(null)
    void load()
    void refreshQueues()
  }

  const s = shown
  const waiting = tab === "pending" || !!rows?.some((r) => r.review_status === "pending")
  return (
    <div className="space-y-4">
      <Tabs value={tab} onValueChange={(v) => { setTab(v); setOffset(0); setRows(null) }}>
        <TabsList aria-label="Service review status">
          {TABS.map((t) => <TabsTrigger key={t.value} value={t.value}>{t.label}{t.value === tab && rows && !error ? ` (${total})` : ""}</TabsTrigger>)}
        </TabsList>
      </Tabs>

      {error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
          <span>{error} Service review may not be set up on this environment yet.</span>
          <Button variant="outline" size="sm" onClick={() => void load()}>Retry</Button>
        </div>
      ) : null}

      <Card className="gap-0 overflow-hidden py-0">
        {rows === null ? (
          <div className="p-4" aria-busy="true" aria-label="Loading services"><Skeleton className="h-10 w-full" /></div>
        ) : rows.length === 0 ? (
          error ? null : tab === "pending"
            ? <EmptyState icon={CheckCircle2} title="All clear" hint="New and edited expert services appear here for review." />
            : <EmptyState icon={PackageSearch} title="No services in this tab" hint="Services move here as they are reviewed." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-52">Service</TableHead>
                <TableHead>Expert</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead>Status</TableHead>
                {waiting ? <TableHead>Waiting</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <RecordRow key={r.id} data-state={openId === r.id ? "selected" : undefined} onOpen={() => { reset(); setDecideError(null); setOpenId(r.id) }}>
                  <TableCell className="max-w-[22rem]">
                    <div className="truncate font-medium" title={r.title}>{r.title}</div>
                  </TableCell>
                  <TableCell>{expertOf(r)}</TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">{priceOf(r)}</TableCell>
                  <TableCell><MerchantStatusBadge status={statusOf(r)} /></TableCell>
                  {waiting ? <TableCell>{r.review_status === "pending" ? <RelativeAge iso={r.updated_at} /> : <span className="text-muted-foreground">-</span>}</TableCell> : null}
                </RecordRow>
              ))}
            </TableBody>
          </Table>
        )}
        {total > PAGE ? (
          <div className="flex items-center justify-between gap-2 border-t px-4 py-3 text-sm text-muted-foreground">
            <span>{offset + 1}-{Math.min(offset + PAGE, total)} of {total}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>Previous</Button>
              <Button variant="outline" size="sm" disabled={offset + PAGE >= total} onClick={() => setOffset(offset + PAGE)}>Next</Button>
            </div>
          </div>
        ) : null}
      </Card>

      <Sheet
        open={!!open}
        onOpenChange={(o) => { if (!o) setOpenId(null) }}
        size="md"
        title={s ? <TitleWithStatus title={s.title} status={<MerchantStatusBadge status={statusOf(s)} />} /> : "Service"}
        description={s ? expertOf(s) : undefined}
        bodyClassName="space-y-4"
        footer={s && canReview ? (
          <>
            {s.review_status !== "rejected" ? (
              <Button variant="ghost" className={cn(BLOCK, DANGER_QUIET)} disabled={busy || !ready} onClick={() => void decide("reject")}>{s.review_status === "approved" ? "Take down" : "Reject"}</Button>
            ) : null}
            {s.review_status !== "approved" ? (
              <Button className={BLOCK} disabled={busy} onClick={() => void decide("approve")}>{s.review_status === "rejected" ? "Approve again" : "Approve"}</Button>
            ) : null}
          </>
        ) : null}
      >
        {s ? (
          <>
            {decideError ? <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{decideError}</p> : null}
            <Group>
              <Fact label="Price">{priceOf(s)}{s.package_label ? ` · ${s.package_label}` : ""}</Fact>
              <Fact label="Delivered"><span className="capitalize">{s.fulfillment_type?.replace(/_/g, " ") || "-"}</span></Fact>
              <Fact label="Duration">{s.default_duration_minutes ? `${s.default_duration_minutes} minutes` : "-"}</Fact>
              <Fact label="Published">{s.is_published ? "Yes" : "No"}{s.expert && !s.expert.is_published ? " (the expert profile is not published)" : ""}</Fact>
            </Group>
            <Group title="Description"><p className="whitespace-pre-wrap py-2 text-sm">{s.short_description || "-"}</p></Group>
            {s.review_note ? <Group title="Seller sees"><p className="whitespace-pre-wrap py-2 text-sm">{s.review_note}</p></Group> : null}
            {!canReview ? (
              <p className="text-sm text-muted-foreground">Your role can view this service but not decide on it.</p>
            ) : s.review_status !== "rejected" ? (
              <DecisionFields reasons={reasons} selected={key} onSelect={setKey} message={message} onMessage={setMessage} label={s.review_status === "approved" ? "Reason (needed to take down)" : "Reason (needed to reject)"} />
            ) : null}
          </>
        ) : null}
      </Sheet>
    </div>
  )
}
