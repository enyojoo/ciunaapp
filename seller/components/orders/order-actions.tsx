"use client"
import * as React from "react"
import { Button, Field, Sheet, Textarea, cn } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { useOrderAction } from "./use-order-action"
import { HandoverSheet } from "./handover-sheet"
import { RejectSheet } from "./reject-sheet"
import { isNotCollected, type SellerOrder } from "./format"

/** Detail action bar. Shows only the actions the API lists. Sticky above the bottom nav on phones. */
export function OrderActions({ order, onDone, layout = "bar" }: { order: SellerOrder; onDone: (o: SellerOrder) => void; /** `panel`: the footer of the 340px order panel (block buttons, 48px). `bar`: the sticky detail bar on phones, in flow from 768px. */ layout?: "bar" | "panel" | "header" | "sheet" }) {
  const { t } = useT()
  const { run, busy } = useOrderAction()
  const [sheet, setSheet] = React.useState<"reject" | "fulfill" | "handover" | "complete" | null>(null)
  const [note, setNote] = React.useState("")
  const [content, setContent] = React.useState("")
  const [touched, setTouched] = React.useState(false)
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

  const close = () => { setSheet(null); setTouched(false) }
  const fulfillOk = note.trim().length > 0 && (!digital || content.trim().length > 0)

  async function instant(a: "accept" | "start" | "ready") {
    const r = await run(order.id, a)
    if (r.ok) onDone(r.order)
  }
  async function fulfill() {
    setTouched(true)
    if (!fulfillOk) return
    const r = await run(order.id, "fulfill", { note: note.trim(), ...(digital ? { digitalContent: content.trim() } : {}) })
    if (r.ok) { close(); setNote(""); setContent(""); onDone(r.order) }
  }

  const panel = layout === "panel" || layout === "sheet"
  const header = layout === "header"
  const sticky = header ? "hidden md:block" : layout === "sheet" ? "sticky bottom-0 z-10 mt-auto -mx-5 -mb-4 bg-white px-5 pb-4 pt-3" : panel ? "sticky bottom-0 z-10 mt-auto -mx-5 -mb-5 bg-white px-5 pb-5 pt-3" : "cn-sticky fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 bg-white px-4 py-3 shadow-[0_-1px_0_var(--color-hairline)] md:hidden"
  const size = panel || header ? undefined : "lg"
  const grow = panel ? "flex-1" : header ? "" : "flex-1"
  return (
    <>
      <div className={cn(sticky)}>
        <div className={cn("mx-auto flex max-w-[1100px] gap-2", header && "justify-end")}>
          {has("reject") ? <Button size={size} variant="danger-quiet" className={cn(grow, "order-first")} onClick={() => setSheet("reject")}>{t("orders.action.reject")}</Button> : null}
          {has("accept") ? <Button size={size} className={grow} busy={busy === `${order.id}:accept`} onClick={() => instant("accept")}>{t("orders.action.accept")}</Button> : null}
          {showStart ? <Button size={size} className={grow} variant={primary === "start" ? "default" : "secondary"} busy={busy === `${order.id}:start`} onClick={() => instant("start")}>{t("orders.action.start")}</Button> : null}
          {showReady ? <Button size={size} className={grow} variant={primary === "ready" ? "default" : "secondary"} busy={busy === `${order.id}:ready`} onClick={() => instant("ready")}>{t("orders.action.ready")}</Button> : null}
          {showHandover ? <Button size={size} className={grow} onClick={() => setSheet("handover")}>{t("orders.action.handover")}</Button> : null}
          {showComplete ? <Button size={size} className={grow} onClick={() => setSheet("complete")}>{t("orders.action.completeOrder")}</Button> : null}
          {showFulfill ? <Button size={size} className={grow} variant={primary === "fulfill" ? "default" : "secondary"} onClick={() => setSheet("fulfill")}>{t("orders.action.fulfill")}</Button> : null}
        </div>
      </div>

      {pickup ? <HandoverSheet order={order} open={sheet === "handover" || sheet === "complete"} startWithoutCode={sheet === "complete"} onOpenChange={(o) => !o && setSheet(null)} onDone={onDone} /> : null}

      {has("reject") ? <RejectSheet order={order} open={sheet === "reject"} onOpenChange={(o) => !o && close()} onDone={onDone} /> : null}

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
