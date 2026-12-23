"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { CalendarX } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { formatDateTime } from "@/components/merchants/merchant-lib"
import { cn } from "@/lib/utils"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { officeFetch } from "@/lib/api-client"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { DetailRow } from "@/components/finance/finance-ui"
import Link from "next/link"
import { api, jsonBody } from "@/components/merchants/merchant-lib"
import { usePermissions } from "@/lib/permissions"

type ExpertProfileEmbed = { id: string; display_name: string; category: string } | null
type ExpertServiceEmbed = { id: string; title: string; pricing_type: string } | null
type ExpertSlotEmbed = { id: string; slot_start: string; slot_end: string; status: string } | null

type BookingRow = {
  id: string
  user_id: string
  expert_profile_id: string
  expert_service_id: string | null
  expert_service_slot_id: string | null
  status: string
  transaction_id?: string | null
  slot_start: string | null
  slot_end: string | null
  pricing_type_snapshot: string | null
  message: string | null
  created_at: string
  expert_profiles: ExpertProfileEmbed
  expert_services: ExpertServiceEmbed
  expert_service_slots: ExpertSlotEmbed
}

type ProfileOption = { id: string; display_name: string }

const STATUS_OPTIONS = ["pending", "confirmed", "completed", "cancelled"] as const

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-warning-surface text-warning-text",
  confirmed: "bg-primary-tint text-primary-text",
  completed: "bg-success-surface text-success-text",
  cancelled: "bg-neutral-surface text-neutral-text",
}
/** Bookings paid through the marketplace carry the order's public id and are changed on the order. */
const orderIdOf = (r: { transaction_id?: string | null }) => (/^MK/i.test(r.transaction_id || "") ? (r.transaction_id as string) : null)
const cap = (v: string) => v.charAt(0).toUpperCase() + v.slice(1)

export default function OfficeBookingsPage() {
  const [rows, setRows] = useState<BookingRow[]>([])
  const [profiles, setProfiles] = useState<ProfileOption[]>([])
  const [filterProfileId, setFilterProfileId] = useState<string>("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [draft, setDraft] = useState("")
  const [actionError, setActionError] = useState<string | null>(null)
  const { can } = usePermissions()
  const current = rows.find((r) => r.id === openId) ?? null
  const shown = useLastValue(current)

  const loadProfiles = useCallback(async () => {
    try {
      const res = await officeFetch("/api/admin/expert/profiles")
      if (!res.ok) return
      const j = await res.json()
      const list = (j.profiles || []) as { id: string; display_name: string }[]
      setProfiles(list.map((p) => ({ id: p.id, display_name: p.display_name })))
    } catch {
      setProfiles([])
    }
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const q = filterProfileId.trim() ? `?expert_profile_id=${encodeURIComponent(filterProfileId.trim())}` : ""
      const res = await officeFetch(`/api/admin/expert/bookings${q}`)
      if (!res.ok) throw new Error("load")
      const j = await res.json()
      setRows((j.bookings || []) as BookingRow[])
    } catch {
      setRows([])
      setError("Could not load bookings.")
    } finally {
      setLoading(false)
    }
  }, [filterProfileId])

  useEffect(() => {
    void loadProfiles()
  }, [loadProfiles])

  useEffect(() => {
    void load()
  }, [load])

  const displaySlot = (r: BookingRow) => {
    const sl = r.expert_service_slots
    if (sl?.slot_start && sl?.slot_end) {
      return `${formatDateTime(sl.slot_start)} → ${formatDateTime(sl.slot_end)}`
    }
    if (r.slot_start && r.slot_end) {
      return `${formatDateTime(r.slot_start)} → ${formatDateTime(r.slot_end)}`
    }
    return "—"
  }

  const patch = async (id: string, path: string, body: unknown) => {
    setUpdatingId(id)
    setActionError(null)
    const res = await api(path, jsonBody("PATCH", body))
    if (res.ok) await load()
    else setActionError(res.code ? res.error : "Could not update the booking. It may be a marketplace order: change it there.")
    setUpdatingId(null)
  }
  const patchStatus = (id: string, status: string, message?: string) =>
    patch(id, `/api/admin/expert/bookings/${id}`, { status, ...(message !== undefined ? { message } : {}) })

  const profileNameById = useMemo(() => {
    const m = new Map<string, string>()
    for (const p of profiles) m.set(p.id, p.display_name)
    return m
  }, [profiles])

  const expertNameOf = (r: BookingRow) => r.expert_profiles?.display_name ?? profileNameById.get(r.expert_profile_id) ?? r.expert_profile_id
  const serviceOf = (r: BookingRow) => r.expert_services?.title ?? (r.expert_service_id ? r.expert_service_id.slice(0, 8) : "—")
  const statusPill = (status: string) => (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", STATUS_STYLE[status] ?? "bg-neutral-surface text-neutral-text")}>
      {cap(status.replace(/_/g, " "))}
    </span>
  )

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="Expert bookings"
          description="Bookings customers made with experts. Change a status here to confirm, complete or cancel a booking."
          actions={<Button variant="outline" onClick={() => void load()} disabled={loading}>Refresh</Button>}
        />

        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="ex-filter-profile" className="text-xs text-muted-foreground">Expert</Label>
            <Select value={filterProfileId || "__all__"} onValueChange={(v) => setFilterProfileId(v === "__all__" ? "" : v)}>
              <SelectTrigger id="ex-filter-profile" className="w-full min-w-[220px] sm:w-[240px]">
                <SelectValue placeholder="All experts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All experts</SelectItem>
                {profiles.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.display_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {filterProfileId ? (
            <Button variant="ghost" onClick={() => setFilterProfileId("")}>Clear</Button>
          ) : null}
        </div>

        {error ? (
          <p className="flex flex-wrap items-center gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void load()}>Retry</Button>
          </p>
        ) : null}

        <Card className="gap-0 overflow-hidden py-0">
          <div className="border-b px-4 py-3">
            <h2 className="text-base font-semibold">Bookings</h2>
            <p className="text-sm text-muted-foreground">Open a booking to change its status. An edited message is saved together with that change.</p>
          </div>
          {loading ? (
            <div className="space-y-3 p-4" aria-busy="true" aria-label="Loading bookings">
              {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={CalendarX}
              title={filterProfileId ? "No bookings for this expert" : "No expert bookings yet"}
              hint={filterProfileId ? "Clear the filter to see every booking." : "Bookings appear here as customers book experts."}
              action={filterProfileId ? <Button variant="outline" onClick={() => setFilterProfileId("")}>Clear filter</Button> : undefined}
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Created</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Expert</TableHead>
                  <TableHead>Service</TableHead>
                  <TableHead>Slot</TableHead>
                  <TableHead>Pricing</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Message</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <RecordRow key={r.id} onOpen={() => { setDraft(r.message ?? ""); setActionError(null); setOpenId(r.id) }}>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(r.created_at)}</TableCell>
                    <TableCell className="max-w-[120px] truncate font-mono text-xs" title={r.user_id}>{r.user_id}</TableCell>
                    <TableCell className="max-w-[160px] truncate" title={expertNameOf(r)}>{expertNameOf(r)}</TableCell>
                    <TableCell className="max-w-[160px] truncate" title={serviceOf(r)}>{serviceOf(r)}</TableCell>
                    <TableCell className="min-w-[220px] text-xs text-muted-foreground">{displaySlot(r)}</TableCell>
                    <TableCell className="capitalize">{r.pricing_type_snapshot || r.expert_services?.pricing_type || "—"}</TableCell>
                    <TableCell>{statusPill(r.status)}</TableCell>
                    <TableCell className="max-w-[200px] truncate text-muted-foreground" title={r.message ?? undefined}>{r.message || "—"}</TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>
      <Sheet
        open={Boolean(current)}
        onOpenChange={(o) => { if (!o) setOpenId(null) }}
        title={shown ? `Booking with ${expertNameOf(shown)}` : "Booking"}
        description={shown ? formatDateTime(shown.created_at) : undefined}
        footer={shown ? (
          orderIdOf(shown) ? (
            <>
              <Button asChild variant="outline" className="mr-auto"><Link href={`/marketplace?order=${orderIdOf(shown)}`}>Open order</Link></Button>
              {can("orders.manage") && shown.status !== "completed" && shown.status !== "cancelled" ? (
                <>
                  <Button variant="outline" disabled={updatingId === shown.id} onClick={() => void patch(shown.id, `/api/admin/marketplace/orders/${orderIdOf(shown)}/booking`, { status: "in_progress" })}>Mark in progress</Button>
                  <Button disabled={updatingId === shown.id} onClick={() => void patch(shown.id, `/api/admin/marketplace/orders/${orderIdOf(shown)}/booking`, { status: "completed" })}>Mark completed</Button>
                </>
              ) : null}
            </>
          ) : can("experts.manage") ? (
            <>
              <Label htmlFor="booking-status" className="mr-auto text-sm text-muted-foreground">Change status</Label>
              <Select value={shown.status} disabled={updatingId === shown.id} onValueChange={(v) => void patchStatus(shown.id, v, draft)}>
                <SelectTrigger id="booking-status" className="w-[160px]" aria-label={`Status for the booking with ${expertNameOf(shown)}`}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((st) => <SelectItem key={st} value={st}>{cap(st)}</SelectItem>)}
                </SelectContent>
              </Select>
            </>
          ) : null
        ) : null}
      >
        {shown && (
          <div className="space-y-4">
            {actionError ? <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{actionError}</p> : null}
            {orderIdOf(shown) ? <p className="rounded-md bg-neutral-surface px-3 py-2 text-sm text-neutral-text">Paid through the marketplace. Rescheduling, cancelling and refunds are on the order.</p> : null}
            <dl className="divide-y">
              <DetailRow label="Status">{statusPill(shown.status)}</DetailRow>
              <DetailRow label="User"><span className="break-all font-mono text-xs">{shown.user_id}</span></DetailRow>
              <DetailRow label="Expert">{expertNameOf(shown)}</DetailRow>
              <DetailRow label="Service">{serviceOf(shown)}</DetailRow>
              <DetailRow label="Slot">{displaySlot(shown)}</DetailRow>
              <DetailRow label="Pricing"><span className="capitalize">{shown.pricing_type_snapshot || shown.expert_services?.pricing_type || "—"}</span></DetailRow>
            </dl>
            {orderIdOf(shown) ? (
              shown.message ? <dl><DetailRow label="Message"><span className="whitespace-pre-wrap">{shown.message}</span></DetailRow></dl> : null
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="booking-message">Message</Label>
                <Textarea id="booking-message" rows={4} value={draft} disabled={updatingId === shown.id || !can("experts.manage")} onChange={(e) => setDraft(e.target.value)} />
                <p className="text-xs text-muted-foreground">Saved together with the next status change.</p>
              </div>
            )}
          </div>
        )}
      </Sheet>
    </OfficeDashboardLayout>
  )
}
