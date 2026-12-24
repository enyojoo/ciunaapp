"use client"

import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { api, jsonBody, errorText, formatDateTime } from "@/components/merchants/merchant-lib"
import { formatMoney } from "@/components/finance/finance-lib"
import { usePermissions } from "@/lib/permissions"
import { DANGER_QUIET, Eyebrow } from "@/components/merchants/record-ui"
import { cn } from "@/lib/utils"

const alertBox = "rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text"
const noticeBox = "rounded-md bg-success-surface px-3 py-2 text-sm text-success-text"

/**
 * Cancel and/or refund an order that is past acceptance, fully or in part (finance.manage). The refund is created
 * pending; returning the money is recorded separately, or sent through YooKassa only when that box is ticked.
 */
export function RefundSection({ order, refunds, disputeId, onChanged }: { order: any; refunds: any[]; disputeId?: string; onChanged: () => void | Promise<void> }) {
  const { can } = usePermissions()
  const [open, setOpen] = useState(!!disputeId)
  const [amount, setAmount] = useState("")
  const [reason, setReason] = useState("")
  const [cancel, setCancel] = useState(false)
  const [recover, setRecover] = useState(true)
  const [viaProvider, setViaProvider] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  // The same request keeps its key, so a retry after a lost answer never creates a second refund.
  const request = useRef<{ signature: string; key: string } | null>(null)

  const paid = ["paid", "refund_pending", "refunded"].includes(order.payment_state)
  const state: string = order.fulfillment_state
  if (!can("finance.manage") || !paid || !["accepted", "in_progress", "fulfilled", "cancelled"].includes(state)) return null

  const currency: string = order.snapshot.totals.payCurrency
  const left = Math.max(0, Math.round((Number(order.snapshot.totals.total) - refunds.reduce((sum, r) => sum + Number(r.amount), 0)) * 100) / 100)
  const canCancel = state !== "cancelled"
  const yookassa = (order.attempts || []).some((a: any) => a.rail === "yookassa" && a.state === "succeeded")
  const value = amount.trim() === "" ? (cancel ? 0 : NaN) : Number(amount)
  const problem =
    !Number.isFinite(value) || value < 0 || Math.round(value * 100) / 100 !== value ? "Enter an amount with at most two decimals."
    : value === 0 && !cancel ? "Enter an amount above zero, or cancel the order."
    : value > left ? `At most ${formatMoney(left, currency)} is left to refund.`
    : reason.trim().length < 5 ? "Give a reason of at least 5 characters."
    : null

  const submit = async () => {
    const body = { amount: value, reason: reason.trim(), cancel: canCancel && cancel, recoverFromSeller: recover, ...(viaProvider && value > 0 ? { viaProvider: true } : {}), ...(disputeId ? { disputeId } : {}) }
    const signature = JSON.stringify([order.id, body.amount, body.reason, body.cancel, body.recoverFromSeller, disputeId ?? null])
    if (request.current?.signature !== signature) request.current = { signature, key: crypto.randomUUID() }
    setBusy(true); setError(null); setNotice(null)
    const r = await api<{ providerRefund?: { state?: string; error?: string } }>(`/api/admin/marketplace/orders/${order.id}/refund`, jsonBody("POST", { ...body, idempotencyKey: request.current.key }))
    setBusy(false)
    if (!r.ok) { setError(r.error); return }
    request.current = null
    const provider = r.data.providerRefund
    if (provider?.error) setError(`The refund was saved, but YooKassa did not send it. ${errorText(provider.error)}`)
    else setNotice(body.amount === 0 ? "Order cancelled." : provider?.state === "completed" ? "Refund sent through YooKassa." : "Refund created. Record it below once the money is returned.")
    setAmount(""); setReason(""); setCancel(false); setViaProvider(false); setOpen(false)
    await onChanged()
  }

  return (
    <div className="space-y-3 border-t pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Eyebrow>Cancel or refund</Eyebrow>
        <Button size="sm" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close" : canCancel ? "Cancel or refund order" : "Add a refund"}</Button>
      </div>
      {notice ? <p role="status" className={noticeBox}>{notice}</p> : null}
      {error ? <p role="alert" className={alertBox}>{error}</p> : null}
      {open ? (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="refund-amount">Refund amount ({currency})</Label>
            <div className="flex gap-2">
              <Input id="refund-amount" inputMode="decimal" className="tabular-nums" value={amount} onChange={(e) => setAmount(e.target.value)} />
              <Button type="button" variant="outline" disabled={left === 0} onClick={() => setAmount(String(left))}>All {formatMoney(left, currency)}</Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="refund-reason">Reason</Label>
            <Textarea id="refund-reason" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <div className="divide-y text-sm font-semibold">
            {canCancel ? <label className="flex items-center justify-between gap-3 py-3">Also cancel the order<Checkbox checked={cancel} onCheckedChange={(c) => setCancel(c === true)} /></label> : null}
            <label className="flex items-center justify-between gap-3 py-3">Take it back from the seller&apos;s earnings<Checkbox checked={recover} onCheckedChange={(c) => setRecover(c === true)} /></label>
            {yookassa ? <label className="flex items-center justify-between gap-3 py-3">Send the money through YooKassa now<Checkbox checked={viaProvider} onCheckedChange={(c) => setViaProvider(c === true)} /></label> : null}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {problem ? <p className="w-full text-sm text-muted-foreground" role="status">{problem}</p> : null}
            <Button variant="ghost" className={cn("h-12 w-full", DANGER_QUIET)} disabled={busy || !!problem} onClick={() => setConfirming(true)}>{busy ? "Saving..." : cancel && canCancel ? "Cancel order" : "Create refund"}</Button>
          </div>
        </div>
      ) : null}
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{cancel && canCancel ? "Cancel this order?" : "Create this refund?"}</AlertDialogTitle>
            <AlertDialogDescription>
              Order {order.public_id}: {value > 0 ? `refund ${formatMoney(value, currency)}` : "no refund"}{cancel && canCancel ? ", and cancel the order" : ""}.{viaProvider && value > 0 ? " The money is sent through YooKassa now." : ""} The customer and seller are told. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Back</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => void submit()}>Confirm</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

/** Booking status and a move to another open time (orders.manage). Cancelling is in the refund section. */
export function BookingSection({ order, onChanged }: { order: any; onChanged: () => void | Promise<void> }) {
  const { can } = usePermissions()
  const [booking, setBooking] = useState<{ current: any; openSlots: any[] } | null>(null)
  const [slotId, setSlotId] = useState("")
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (order.line !== "experts" || !can("orders.manage")) return null

  const url = `/api/admin/marketplace/orders/${order.id}/booking`
  const load = async () => {
    setError(null)
    const r = await api<{ current: any; openSlots: any[] }>(url)
    if (r.ok) { setBooking({ current: r.data.current ?? null, openSlots: r.data.openSlots || [] }); setSlotId("") }
    else setError(r.error)
  }
  const patch = async (body: unknown) => {
    setBusy(true); setError(null)
    const r = await api(url, jsonBody("PATCH", body))
    setBusy(false)
    if (!r.ok) { setError(r.error); return }
    setReason("")
    if (booking) await load()
    await onChanged()
  }
  const movable = order.payment_state === "paid" && ["awaiting_acceptance", "accepted", "in_progress"].includes(order.fulfillment_state)

  return (
    <div className="space-y-3 border-t pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Eyebrow>Booking (experts only)</Eyebrow>
        <div className="flex flex-wrap gap-2">
          {order.fulfillment_state === "accepted" ? <Button size="sm" variant="outline" disabled={busy} onClick={() => void patch({ status: "in_progress" })}>Mark in progress</Button> : null}
          {["accepted", "in_progress"].includes(order.fulfillment_state) ? <Button size="sm" disabled={busy} onClick={() => void patch({ status: "completed" })}>Mark completed</Button> : null}
          {!booking ? <Button size="sm" variant="outline" onClick={() => void load()}>Show time</Button> : null}
        </div>
      </div>
      {error ? <p role="alert" className={alertBox}>{error}</p> : null}
      {booking ? (
        booking.current ? (
          <>
            <p className="text-sm">Booked for <span className="font-medium">{formatDateTime(booking.current.slot_start)}</span></p>
            {movable ? (
              booking.openSlots.length === 0 ? <p className="text-sm text-muted-foreground">There are no other open times for this service.</p> : (
                <div className="space-y-3 rounded-lg border p-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="booking-slot">New time</Label>
                    <Select value={slotId} onValueChange={setSlotId}>
                      <SelectTrigger id="booking-slot" className="w-full"><SelectValue placeholder="Choose an open time" /></SelectTrigger>
                      <SelectContent>{booking.openSlots.map((s) => <SelectItem key={s.id} value={s.id}>{formatDateTime(s.slot_start)}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="booking-reason">Reason for moving</Label>
                    <Input id="booking-reason" value={reason} maxLength={1000} onChange={(e) => setReason(e.target.value)} />
                  </div>
                  <div className="flex justify-end">
                    <Button disabled={busy || !slotId || reason.trim().length < 5} onClick={() => void patch({ slotId, reason: reason.trim() })}>Reschedule</Button>
                  </div>
                </div>
              )
            ) : null}
          </>
        ) : <p className="text-sm text-muted-foreground">This booking has no reserved time.</p>
      ) : null}
    </div>
  )
}

/** The buyer and seller messages, read only. Loaded on request because every read is recorded in the audit log. */
export function ChatSection({ orderId }: { orderId: string }) {
  const { can } = usePermissions()
  const [chat, setChat] = useState<{ available: boolean; messages: any[] } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!can("orders.manage")) return null

  const load = async () => {
    setBusy(true); setError(null)
    const r = await api<{ available: boolean; messages: any[] }>(`/api/admin/marketplace/orders/${orderId}/messages`)
    setBusy(false)
    if (r.ok) setChat({ available: r.data.available !== false, messages: r.data.messages || [] })
    else setError(r.error)
  }

  return (
    <div className="space-y-3 border-t pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Eyebrow>Order chat (read only, audited)</Eyebrow>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void load()}>{chat ? "Reload chat" : "Read chat"}</Button>
      </div>
      {error ? <p role="alert" className={alertBox}>{error}</p> : null}
      {!chat ? <p className="text-xs text-muted-foreground">Read only. Opening it is recorded in the audit log.</p>
        : !chat.available ? <p className="text-sm text-muted-foreground">Order chat is not switched on yet.</p>
        : chat.messages.length === 0 ? <p className="text-sm text-muted-foreground">No messages on this order.</p>
        : (
          <ol className="space-y-2">
            {chat.messages.map((m) => (
              <li key={m.id} className="rounded-md bg-neutral-surface px-3 py-2 text-sm">
                <p className="text-xs text-muted-foreground"><span className="font-medium capitalize">{m.senderKind}</span> · {formatDateTime(m.createdAt)}</p>
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
              </li>
            ))}
          </ol>
        )}
    </div>
  )
}
