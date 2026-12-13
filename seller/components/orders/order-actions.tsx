"use client"
import * as React from "react"
import { Banner, Button, Field, Sheet, Textarea, cn } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { formatMoneyDisplay } from "@ciuna/shared"
import { useOrderAction } from "./use-order-action"
import { HandoverSheet } from "./handover-sheet"
import { isNotCollected, orderTotal, type SellerOrder } from "./format"

/** Detail action bar. Shows only the actions the API lists. Sticky above the bottom nav on phones. */
export function OrderActions({ order, onDone }: { order: SellerOrder; onDone: (o: SellerOrder) => void }) {
  const { t } = useT()
  const { run, busy } = useOrderAction()
  const [sheet, setSheet] = React.useState<"reject" | "fulfill" | "handover" | "complete" | null>(null)
  const [reason, setReason] = React.useState("")
  const [note, setNote] = React.useState("")
  const [content, setContent] = React.useState("")
  const [touched, setTouched] = React.useState(false)
  const [rejectError, setRejectError] = React.useState<string | null>(null)
  const digital = order.fulfillmentMode === "digital"
  const has = (a: string) => (order.actions as string[]).includes(a)
  const pickup = !!order.pickup
  const request = !!order.deliveryRequest
  const notCollected = isNotCollected(order)
  const ready = !!order.pickup?.readyAt
  // Pickup: Start preparing, Ready for pickup, Hand over. Not collected: Complete order (hand over with a reason). A delivery request is arranged and marked delivered in its own card.
  const showStart = has("start")
  const showReady = pickup && has("ready") && !ready && !notCollected
  const showHandover = pickup && has("handover") && ready && !notCollected
  const showComplete = pickup && has("handover") && notCollected
  const showFulfill = has("fulfill") && !pickup && !request
  const primary = has("accept") ? "accept" : showComplete ? "complete" : showHandover ? "handover" : showReady && !showStart ? "ready" : showStart && !request ? "start" : showFulfill && !showStart ? "fulfill" : null
  const anything = has("accept") || has("reject") || showStart || showReady || showHandover || showComplete || showFulfill
  if (!anything) return null

  const close = () => { setSheet(null); setTouched(false); setRejectError(null) }
  const reasonOk = reason.trim().length >= 3
  const fulfillOk = note.trim().length > 0 && (!digital || content.trim().length > 0)

  async function instant(a: "accept" | "start" | "ready") {
    const r = await run(order.id, a)
    if (r.ok) onDone(r.order)
  }
  async function reject() {
    setTouched(true)
    if (!reasonOk) return
    setRejectError(null)
    const r = await run(order.id, "reject", { reason: reason.trim() }, { quietErrors: true })
    if (r.ok) { close(); setReason(""); onDone(r.order) }
    else setRejectError(r.code === "REJECT_NOT_ALLOWED" ? t("orders.reject.cantNow") : r.message)
  }
  async function fulfill() {
    setTouched(true)
    if (!fulfillOk) return
    const r = await run(order.id, "fulfill", { note: note.trim(), ...(digital ? { digitalContent: content.trim() } : {}) })
    if (r.ok) { close(); setNote(""); setContent(""); onDone(r.order) }
  }

  const sticky = "fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-hairline bg-white px-4 py-3 md:static md:z-auto md:border-0 md:bg-transparent md:p-0"
  return (
    <>
      <div className={cn(sticky)}>
        <div className="mx-auto flex max-w-[1100px] gap-2 md:flex-wrap md:justify-end [&>button]:flex-1 md:[&>button]:flex-none">
          {has("accept") ? <Button size="lg" className="min-h-12" busy={busy === `${order.id}:accept`} onClick={() => instant("accept")}>{t("orders.action.accept")}</Button> : null}
          {showStart ? <Button size="lg" className="min-h-12" variant={primary === "start" ? "default" : "secondary"} busy={busy === `${order.id}:start`} onClick={() => instant("start")}>{t("orders.action.start")}</Button> : null}
          {showReady ? <Button size="lg" className="min-h-12" variant={primary === "ready" ? "default" : "secondary"} busy={busy === `${order.id}:ready`} onClick={() => instant("ready")}>{t("orders.action.ready")}</Button> : null}
          {showHandover ? <Button size="lg" className="min-h-12" onClick={() => setSheet("handover")}>{t("orders.action.handover")}</Button> : null}
          {showComplete ? <Button size="lg" className="min-h-12" onClick={() => setSheet("complete")}>{t("orders.action.completeOrder")}</Button> : null}
          {showFulfill ? <Button size="lg" className="min-h-12" variant={primary === "fulfill" ? "default" : "secondary"} onClick={() => setSheet("fulfill")}>{t("orders.action.fulfill")}</Button> : null}
          {has("reject") ? <Button size="lg" className="order-first min-h-12 md:order-none" variant="secondary" onClick={() => setSheet("reject")}>{t("orders.action.reject")}</Button> : null}
        </div>
      </div>

      {pickup ? <HandoverSheet order={order} open={sheet === "handover" || sheet === "complete"} startWithoutCode={sheet === "complete"} onOpenChange={(o) => !o && setSheet(null)} onDone={onDone} /> : null}

      <Sheet
        open={sheet === "reject"}
        onOpenChange={(o) => !o && close()}
        title={t("orders.reject.title")}
        description={order.totals ? t("orders.reject.bodyRefund", { amount: formatMoneyDisplay(orderTotal(order), order.totals.currency) }) : t("orders.reject.body")}
        footer={
          <>
            <Button variant="secondary" size="lg" onClick={close} disabled={busy !== null}>{t("action.cancel")}</Button>
            <Button variant="destructive" size="lg" onClick={reject} disabled={!reasonOk} busy={busy === `${order.id}:reject`}>{t("orders.reject.confirm")}</Button>
          </>
        }
      >
        {rejectError ? <div className="mb-3"><Banner tone="warning" title={rejectError} /></div> : null}
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={t("orders.reject.reason")}>
          {(["stock", "busy", "closing", "range"] as const).map((k) => {
            const label = t(`orders.reject.why.${k}`)
            return <button key={k} type="button" aria-pressed={reason === label} onClick={() => setReason(label)} className={cn("min-h-10 rounded-full border px-3.5 text-sm font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", reason === label ? "border-primary bg-primary-tint text-primary-text" : "border-hairline bg-white text-ink hover:bg-neutral-surface")}>{label}</button>
          })}
        </div>
        <Field label={t("orders.reject.reason")} required error={touched && !reasonOk ? t("errors.REASON_REQUIRED") : null}>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder={t("orders.reject.placeholder")} />
        </Field>
      </Sheet>

      <Sheet
        open={sheet === "fulfill"}
        onOpenChange={(o) => !o && close()}
        title={t("orders.fulfill.title")}
        description={t(digital ? "orders.fulfill.bodyDigital" : "orders.fulfill.body")}
        footer={
          <>
            <Button variant="secondary" size="lg" onClick={close} disabled={busy !== null}>{t("action.cancel")}</Button>
            <Button size="lg" onClick={fulfill} busy={busy === `${order.id}:fulfill`}>{t("orders.fulfill.confirm")}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={t("orders.fulfill.note")} required hint={t("orders.fulfill.noteHint")} error={touched && note.trim().length === 0 ? t("errors.NOTE_REQUIRED") : null}>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
          </Field>
          {digital ? (
            <Field label={t("orders.fulfill.content")} required hint={t("orders.fulfill.contentHint")} error={touched && content.trim().length === 0 ? t("errors.DELIVERY_CONTENT_REQUIRED") : null}>
              <Textarea value={content} onChange={(e) => setContent(e.target.value)} maxLength={8000} rows={6} />
            </Field>
          ) : null}
        </div>
      </Sheet>
    </>
  )
}
