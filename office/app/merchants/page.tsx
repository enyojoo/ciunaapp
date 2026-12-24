"use client"

import { useCallback, useEffect, useState } from "react"
import { Search, Store, X } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { MerchantStatusBadge } from "@/components/merchants/merchant-status-badge"
import { RelativeAge } from "@/components/merchants/relative-age"
import { api, type MerchantRow } from "@/components/merchants/merchant-lib"
import { OwnerCell } from "@/components/office/owner-cell"
import { SlaChip } from "@/components/office/sla-chip"
import { SavedViews, type ViewFilters } from "@/components/office/saved-views"
import { usePermissions } from "@/lib/permissions"
import { refreshQueues } from "@/lib/office-queues"
import { RecordRow } from "@/components/office/record-row"
import { MerchantRecord } from "@/components/merchants/merchant-record"
import { Country } from "@/components/merchants/record-ui"
import { cn } from "@/lib/utils"

const PAGE = 50
const TABS = [
  { value: "all", label: "All" },
  { value: "live", label: "Live" },
  { value: "in_review", label: "In review" },
  { value: "paused", label: "Paused" },
  { value: "rejected", label: "Rejected" },
  { value: "suspended", label: "Suspended" },
]
// Waiting times are worked out from the applications themselves, so only while they all fit in one request.
const STATS_LIMIT = 200

function duration(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60000))
  if (min < 60) return `${min}m`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h}h ${min % 60}m`
  return `${Math.floor(h / 24)}d ${h % 24}h`
}

function Stat({ label, value, note, alert }: { label: string; value: React.ReactNode; note?: string; alert?: boolean }) {
  return (
    <div className={cn("min-w-28 flex-1 rounded-2xl border p-4 sm:flex-none", alert ? "bg-destructive-surface" : "bg-card")}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-3xl font-bold tabular-nums">{value}</p>
      {note ? <p className="text-xs font-semibold text-destructive-text">{note}</p> : null}
    </div>
  )
}

export default function MerchantsPage() {
  const [tab, setTab] = useState("in_review")
  const [type, setType] = useState("all")
  const [search, setSearch] = useState("")
  const [q, setQ] = useState("")
  const [offset, setOffset] = useState(0)
  const [rows, setRows] = useState<MerchantRow[]>([])
  const [total, setTotal] = useState(0)
  const [reviewCount, setReviewCount] = useState<number | null>(null)
  const [mine, setMine] = useState(false)
  const [overSla, setOverSla] = useState(false)
  const { can } = usePermissions()
  const canClaim = can("merchants.review")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [stats, setStats] = useState<{ waiting: number; median: string | null; over: number; target: number | null } | null>(null)
  const loadStats = useCallback(async () => {
    const [all, over] = await Promise.all([
      api<{ merchants: MerchantRow[]; total: number }>(`/api/admin/merchants?status=in_review&limit=${STATS_LIMIT}`),
      api<{ total: number }>("/api/admin/merchants?over_sla=1&limit=1"),
    ])
    if (!all.ok || !over.ok) return setStats(null)
    const list = all.data.merchants || []
    const ages = list.map((m) => Date.now() - Date.parse(m.submitted_at ?? m.created_at)).filter(Number.isFinite).sort((a, b) => a - b)
    const mid = Math.floor(ages.length / 2)
    const median = ages.length && all.data.total <= list.length ? duration(ages.length % 2 ? ages[mid] : (ages[mid - 1] + ages[mid]) / 2) : null
    setStats({ waiting: all.data.total ?? 0, median, over: over.data.total ?? 0, target: list.find((m) => m.sla?.limit_hours)?.sla?.limit_hours ?? null })
  }, [])
  useEffect(() => { void loadStats() }, [loadStats])

  useEffect(() => {
    const t = setTimeout(() => { setQ(search.trim()); setOffset(0) }, 300)
    return () => clearTimeout(t)
  }, [search])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const p = new URLSearchParams({ limit: String(PAGE), offset: String(offset) })
    if (tab !== "all") p.set("status", tab)
    if (type !== "all") p.set("type", type)
    if (q) p.set("q", q)
    if (mine) p.set("mine", "1")
    if (overSla) p.set("over_sla", "1")
    const res = await api<{ merchants: MerchantRow[]; total: number }>(`/api/admin/merchants?${p}`)
    if (res.ok) {
      setRows(res.data.merchants)
      setTotal(res.data.total)
      if (tab === "in_review" && !q && type === "all" && !mine && !overSla) setReviewCount(res.data.total)
    } else setError(res.error)
    setLoading(false)
  }, [tab, type, q, offset, mine, overSla])

  useEffect(() => { load() }, [load])

  // keep the in-review count available on other tabs
  useEffect(() => {
    if (tab === "in_review") return
    api<{ total: number }>("/api/admin/merchants?status=in_review&limit=1").then((r) => { if (r.ok) setReviewCount(r.data.total) })
  }, [tab])

  const changed = () => { void load(); void loadStats(); void refreshQueues() }
  // age, target and owner only mean something for applications waiting for a decision
  const queue = tab === "in_review" || mine || overSla
  const reviewColumns = queue || rows.some((m) => m.status === "in_review")
  const columns = 4 + (reviewColumns ? 3 : 0) + (queue ? 0 : 2)
  const current: ViewFilters = { tab, type: type === "all" ? "" : type, q, mine, over_sla: overSla }
  const applyView = (f: ViewFilters) => {
    setTab(String(f.tab || "in_review")); setType(String(f.type || "all")); setSearch(String(f.q || "")); setQ(String(f.q || ""))
    setMine(f.mine === true); setOverSla(f.over_sla === true); setOffset(0)
  }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader title="Merchants" />

        {tab === "in_review" && stats ? (
          <div className="flex flex-wrap gap-3" aria-label="Application queue figures">
            <Stat label="Waiting" value={stats.waiting} />
            {stats.median ? <Stat label="Median age" value={stats.median} /> : null}
            <Stat label="Over SLA" value={stats.over} alert={stats.over > 0} note={stats.target ? `Target under ${stats.target}h` : undefined} />
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="max-w-full overflow-x-auto">
            <Tabs value={tab} onValueChange={(v) => { setTab(v); setOffset(0) }}>
              <TabsList>
                {TABS.map((t) => (
                  <TabsTrigger key={t.value} value={t.value}>
                    {t.label}{t.value === "in_review" && reviewCount !== null ? ` (${reviewCount})` : ""}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 2xl:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input className="h-10 pl-9" type="search" placeholder="Search by name" aria-label="Search merchants by name" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select value={type} onValueChange={(v) => { setType(v); setOffset(0) }}>
              <SelectTrigger className="h-10 w-36" aria-label="Type"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                <SelectItem value="store">Store</SelectItem>
                <SelectItem value="expert">Expert</SelectItem>
              </SelectContent>
            </Select>
            <Button variant={mine ? "default" : "outline"} className="h-10" aria-pressed={mine} onClick={() => { setMine(!mine); setOffset(0) }}>Mine</Button>
            <Button variant={overSla ? "default" : "outline"} className="h-10" aria-pressed={overSla} onClick={() => { setOverSla(!overSla); setOffset(0) }}>Over SLA</Button>
            {(search || type !== "all" || mine || overSla) && (
              <Button variant="ghost" className="h-10" onClick={() => { setSearch(""); setQ(""); setType("all"); setMine(false); setOverSla(false); setOffset(0) }}>
                <X className="mr-1 h-4 w-4" aria-hidden />Clear
              </Button>
            )}
            <SavedViews scope="merchants" current={current} onApply={applyView} />
          </div>
        </div>

        {error && (
          <div className="flex items-center justify-between gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{error}</span>
            <Button variant="outline" className="h-9" onClick={load}>Retry</Button>
          </div>
        )}

        <Card className="gap-0 overflow-hidden py-0">
          <div className="max-h-[calc(100vh-18rem)] min-h-40 overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-neutral-surface">
                <TableRow>
                  <TableHead className="min-w-48">Merchant</TableHead>
                  <TableHead>Type</TableHead>
                  {!queue && <TableHead>Operating in</TableHead>}
                  {!queue && <TableHead>Tier</TableHead>}
                  {reviewColumns && <TableHead>Age</TableHead>}
                  {reviewColumns && <TableHead>SLA</TableHead>}
                  {reviewColumns && <TableHead>Owner</TableHead>}
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && rows.length === 0 && Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={`sk${i}`}>
                    <TableCell colSpan={columns}><Skeleton className="h-8 w-full" /></TableCell>
                  </TableRow>
                ))}
                {rows.map((m) => (
                  <RecordRow key={m.id} data-state={openId === m.id ? "selected" : undefined} onOpen={() => setOpenId(m.id)}>
                    <TableCell>
                      <div className="font-medium" title={m.display_name}>{m.display_name}</div>
                      {m.office_managed ? <div className="text-xs text-muted-foreground">Office-managed</div> : null}
                    </TableCell>
                    <TableCell className="capitalize">{m.type}</TableCell>
                    {!queue && <TableCell><Country code={m.operating_country} /></TableCell>}
                    {!queue && <TableCell className="tabular-nums">{m.kyb_tier ? `Tier ${m.kyb_tier}` : "-"}</TableCell>}
                    {reviewColumns && <TableCell>{m.status === "in_review" ? <RelativeAge iso={m.submitted_at ?? m.created_at} warn /> : <span className="text-muted-foreground">-</span>}</TableCell>}
                    {reviewColumns && <TableCell>{m.status === "in_review" ? <SlaChip sla={m.sla} /> : <span className="text-muted-foreground">-</span>}</TableCell>}
                    {reviewColumns && (
                      <TableCell>
                        {m.status === "in_review"
                          ? <OwnerCell owner={m.owner ?? null} claimUrl={`/api/admin/merchants/${m.id}/claim`} canClaim={canClaim} onChanged={changed} onError={setError} />
                          : <span className="text-muted-foreground">-</span>}
                      </TableCell>
                    )}
                    <TableCell><MerchantStatusBadge status={m.status} /></TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
            {!loading && rows.length === 0 && !error && (
              <EmptyState
                icon={Store}
                title={q || type !== "all" || mine || overSla ? "No merchants match these filters" : tab === "in_review" ? "Nothing is waiting for review" : "No merchants in this tab yet"}
                hint={q || type !== "all" || mine || overSla ? "Try a different search or clear the filters." : tab === "in_review" ? "New applications appear here." : undefined}
              />
            )}
          </div>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span className="tabular-nums">{total === 0 ? "0 merchants" : `${offset + 1}-${Math.min(offset + PAGE, total)} of ${total}`}</span>
          <div className="flex gap-2">
            <Button variant="outline" className="h-10" disabled={offset === 0 || loading} onClick={() => setOffset(Math.max(0, offset - PAGE))}>Previous</Button>
            <Button variant="outline" className="h-10" disabled={offset + PAGE >= total || loading} onClick={() => setOffset(offset + PAGE)}>Next</Button>
          </div>
        </div>
      </div>
      <MerchantRecord variant="sheet" id={openId} onClose={() => setOpenId(null)} onChanged={changed} />
    </OfficeDashboardLayout>
  )
}
