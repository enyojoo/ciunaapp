"use client"

import { StatTile } from "@/components/ui/stat-tile"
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
import { Checkbox } from "@/components/ui/checkbox"
import { jsonBody } from "@/components/merchants/merchant-lib"
import { t } from "@/lib/i18n"

const LINE_LABEL: Record<string, string> = { food: "Food", mart: "Mart", experts: "Experts" }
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
  if (min < 60) return t("{n}m", { n: min })
  const h = Math.floor(min / 60)
  if (h < 24) return t("{h}h {m}m", { h, m: min % 60 })
  return t("{d}d {h}h", { d: Math.floor(h / 24), h: h % 24 })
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
  const [picked, setPicked] = useState<string[]>([])
  const [claiming, setClaiming] = useState(false)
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
    const timer = setTimeout(() => { setQ(search.trim()); setOffset(0) }, 300)
    return () => clearTimeout(timer)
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
  useEffect(() => { setPicked([]) }, [tab, type, q, offset, mine, overSla])

  // keep the in-review count available on other tabs
  useEffect(() => {
    if (tab === "in_review") return
    api<{ total: number }>("/api/admin/merchants?status=in_review&limit=1").then((r) => { if (r.ok) setReviewCount(r.data.total) })
  }, [tab])

  const changed = () => { void load(); void loadStats(); void refreshQueues() }
  // age, target and owner only mean something for applications waiting for a decision
  const queue = tab === "in_review" || mine || overSla
  const reviewColumns = queue || rows.some((m) => m.status === "in_review")
  // Bulk claim: only applications nobody holds yet. Decisions stay one at a time.
  const claimable = queue && canClaim ? rows.filter((m) => m.status === "in_review" && !m.owner) : []
  const chosen = claimable.filter((m) => picked.includes(m.id))
  const claimChosen = async () => {
    setClaiming(true); setError(null)
    const lost: string[] = []
    for (const m of chosen) {
      const r = await api(`/api/admin/merchants/${m.id}/claim`, jsonBody("POST", {}))
      if (!r.ok) lost.push(`${m.display_name}: ${r.error}`)
    }
    setClaiming(false); setPicked([])
    await load(); void loadStats(); void refreshQueues()
    if (lost.length) setError(lost.join(" · "))
  }
  const columns = 3 + (claimable.length ? 1 : 0) + (reviewColumns ? 3 : 0) + (queue ? 0 : 4)
  const current: ViewFilters = { tab, type: type === "all" ? "" : type, q, mine, over_sla: overSla }
  const applyView = (f: ViewFilters) => {
    setTab(String(f.tab || "in_review")); setType(String(f.type || "all")); setSearch(String(f.q || "")); setQ(String(f.q || ""))
    setMine(f.mine === true); setOverSla(f.over_sla === true); setOffset(0)
  }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader title={t("Merchants")} />

        {tab === "in_review" && stats ? (
          <div className="flex flex-wrap gap-3" aria-label={t("Application queue figures")}>
            <StatTile className="min-w-28 flex-1 border sm:flex-none" label={t("Waiting")} value={stats.waiting} />
            {stats.median ? <StatTile className="min-w-28 flex-1 border sm:flex-none" label={t("Median age")} value={stats.median} /> : null}
            <StatTile className="min-w-28 flex-1 border sm:flex-none" label={t("Over SLA")} value={stats.over} alert={stats.over > 0} down delta={stats.target ? t("Target under {h}h", { h: stats.target }) : undefined} />
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="max-w-full overflow-x-auto">
            <Tabs value={tab} onValueChange={(v) => { setTab(v); setOffset(0) }}>
              <TabsList>
                {TABS.map((x) => (
                  <TabsTrigger key={x.value} value={x.value}>
                    {t(`${x.label}##tab`)}{x.value === "in_review" && reviewCount !== null ? ` (${reviewCount})` : ""}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 2xl:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input className="h-10 pl-9" type="search" placeholder={t("Search by name")} aria-label={t("Search merchants by name")} value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select value={type} onValueChange={(v) => { setType(v); setOffset(0) }}>
              <SelectTrigger className="h-10 w-36" aria-label={t("Type")}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("All types")}</SelectItem>
                <SelectItem value="store">{t("Store")}</SelectItem>
                <SelectItem value="expert">{t("Expert")}</SelectItem>
              </SelectContent>
            </Select>
            <Button variant={mine ? "default" : "outline"} className="h-10" aria-pressed={mine} onClick={() => { setMine(!mine); setOffset(0) }}>{t("Mine")}</Button>
            <Button variant={overSla ? "default" : "outline"} className="h-10" aria-pressed={overSla} onClick={() => { setOverSla(!overSla); setOffset(0) }}>{t("Over SLA")}</Button>
            {(search || type !== "all" || mine || overSla) && (
              <Button variant="ghost" className="h-10" onClick={() => { setSearch(""); setQ(""); setType("all"); setMine(false); setOverSla(false); setOffset(0) }}>
                <X className="mr-1 h-4 w-4" aria-hidden />{t("Clear")}
              </Button>
            )}
            <SavedViews scope="merchants" current={current} onApply={applyView} />
            {chosen.length ? <Button className="h-10" disabled={claiming} onClick={() => void claimChosen()}>{t("Claim selected ({n})", { n: chosen.length })}</Button> : null}
          </div>
        </div>

        {error && (
          <div className="flex items-center justify-between gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{error}</span>
            <Button variant="outline" className="h-9" onClick={load}>{t("Retry")}</Button>
          </div>
        )}

        <Card className="gap-0 overflow-hidden py-0">
          <div className="max-h-[calc(100vh-18rem)] min-h-40 overflow-auto">
            <Table columns="merchants" exportable>
              <TableHeader className="sticky top-0 z-10 bg-neutral-surface">
                <TableRow>
                  {claimable.length ? (
                    <TableHead className="w-10">
                      <Checkbox aria-label={t("Select all")} checked={chosen.length === claimable.length} onCheckedChange={(v) => setPicked(v ? claimable.map((m) => m.id) : [])} />
                    </TableHead>
                  ) : null}
                  <TableHead className="min-w-48">{t("Merchant")}</TableHead>
                  <TableHead>{t("Type")}</TableHead>
                  {!queue && <TableHead>{t("Line")}</TableHead>}
                  {!queue && <TableHead>{t("Service city")}</TableHead>}
                  {!queue && <TableHead>{t("Tier")}</TableHead>}
                  {!queue && <TableHead className="text-right">{t("Orders, 30 days")}</TableHead>}
                  {reviewColumns && <TableHead>{t("Age")}</TableHead>}
                  {reviewColumns && <TableHead>{t("SLA")}</TableHead>}
                  {reviewColumns && <TableHead>{t("Owner")}</TableHead>}
                  <TableHead>{t("Status")}</TableHead>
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
                    {claimable.length ? (
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        {m.status === "in_review" && !m.owner ? (
                          <Checkbox aria-label={t("Select {name}", { name: m.display_name })} checked={picked.includes(m.id)} onCheckedChange={(v) => setPicked((all) => (v ? [...all, m.id] : all.filter((x) => x !== m.id)))} />
                        ) : null}
                      </TableCell>
                    ) : null}
                    <TableCell>
                      <div className="font-medium" title={m.display_name}>{m.display_name}</div>
                      {m.office_managed ? <div className="text-xs text-muted-foreground">{t("Office-managed")}</div> : null}
                    </TableCell>
                    <TableCell className="capitalize">{t(`${m.type}##type`)}</TableCell>
                    {!queue && <TableCell>{m.lines?.length ? m.lines.map((l) => t(LINE_LABEL[l] ?? l)).join(", ") : "-"}</TableCell>}
                    {!queue && (
                      <TableCell>
                        <Country code={m.operating_country} />
                        {m.cities?.length ? <div className="text-xs text-muted-foreground" title={m.cities.join(", ")}>{m.cities[0]}{m.cities.length > 1 ? ` +${m.cities.length - 1}` : ""}</div> : null}
                      </TableCell>
                    )}
                    {!queue && <TableCell className="tabular-nums">{m.kyb_tier ? t("Tier {n}", { n: m.kyb_tier }) : "-"}</TableCell>}
                    {!queue && <TableCell className="text-right tabular-nums">{typeof m.orders_30d === "number" ? m.orders_30d : "-"}</TableCell>}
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
                title={q || type !== "all" || mine || overSla ? t("No merchants match these filters") : tab === "in_review" ? t("Nothing is waiting for review") : t("No merchants in this tab yet")}
                hint={q || type !== "all" || mine || overSla ? t("Try a different search or clear the filters.") : tab === "in_review" ? t("New applications appear here.") : undefined}
              />
            )}
          </div>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span className="tabular-nums">{total === 0 ? t("0 merchants") : t("{from}-{to} of {total}", { from: offset + 1, to: Math.min(offset + PAGE, total), total })}</span>
          <div className="flex gap-2">
            <Button variant="outline" className="h-10" disabled={offset === 0 || loading} onClick={() => setOffset(Math.max(0, offset - PAGE))}>{t("Previous")}</Button>
            <Button variant="outline" className="h-10" disabled={offset + PAGE >= total || loading} onClick={() => setOffset(offset + PAGE)}>{t("Next")}</Button>
          </div>
        </div>
      </div>
      <MerchantRecord variant="sheet" id={openId} onClose={() => setOpenId(null)} onChanged={changed} />
    </OfficeDashboardLayout>
  )
}
