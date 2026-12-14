"use client"
import * as React from "react"
import { Button, ConfirmDialog, Field, Sheet, Textarea, cn } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { useOrderAction } from "./use-order-action"
import { HandoverSheet } from "./handover-sheet"
import { RejectSheet } from "./reject-sheet"
import { ladderOf, type SellerOrder } from "./format"

const LABEL: Record<string, string> = { accept: "orders.action.accept", start: "orders.action.start", ready: "orders.action.ready", out_for_delivery: "orders.action.out", handover: "orders.action.handover", complete: "orders.action.completeOrder", deliver: "orders.action.delivered", fulfill: "orders.action.fulfill", arrange_delivery: "orders.action.arrange" }
const BUSY: Record<string, string> = { deliver: "fulfill" }

/** Detail action bar. Shows only the actions the API lists. Sticky above the bottom nav on phones. */
export function OrderActions({ order, onDone, layout = "bar" }: { order: SellerOrder; onDone: (o: SellerOrder) => void; /** `panel`: the footer of the 340px order panel (block buttons, 48px). `bar`: the sticky detail bar on phones, in flow from 768px. */ layout?: "bar" | "panel" | "header" | "sheet" }) {
  const { t } = useT()
  const { run, busy } = useOrderAction()
  const [sheet, setSheet] = React.useState<"reject" | "fulfill" | "handover" | "complete" | "delivered" | null>(null)
  const [note, setNote] = React.useState("")
  const [content, setContent] = React.useState("")
  const [touched, setTouched] = React.useState(false)
  const digital = order.fulfillmentMode === "digital"
  const pickup = !!order.pickup
  const request = !!order.deliveryRequest
  const booking = order.fulfillmentMode === "online_appointment" || order.fulfillmentMode === "in_person_appointment"
  // One main button per stage, from the shared ladder: Accept; then Ready for pickup, Out for delivery or Arrange delivery; then Hand over or Mark delivered.
  // A delivery request is arranged and marked delivered in its own card, so no button is drawn here for those two.
  const L = ladderOf(order)
  const primary = request && (L.primary === "arrange_delivery" || L.primary === "deliver") ? null : L.primary
  const anything = L.canReject || primary !== null
  if (!anything) return null


  const close = () => { setSheet(null); setTouched(false) }
  const fulfillOk = note.trim().length > 0 && (!digital || content.trim().length > 0)

  async function instant(a: "accept" | "start" | "ready" | "out_for_delivery" | "fulfill") {
    const r = await run(order.id, a)
    if (r.ok) onDone(r.order)
  }
  async function fulfill() {
    setTouched(true)
    if (!fulfillOk) return
    const r = await run(order.id, "fulfill", { note: note.trim(), ...(digital ? { digitalContent: content.trim() } : {}) })
    if (r.ok) { close(); setNote(""); setContent(""); onDone(r.order) }
  }

  function press(a: NonNullable<typeof primary>) {
    if (a === "accept" || a === "start" || a === "ready" || a === "out_for_delivery") return void instant(a)
    if (a === "handover") return setSheet("handover")
    if (a === "complete") return setSheet("complete")
    if (a === "deliver") return setSheet("delivered")
    if (a === "fulfill") return setSheet("fulfill")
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
          {L.canReject ? <Button size={size} variant="danger-quiet" className={cn(grow, "order-first")} onClick={() => setSheet("reject")}>{t("orders.action.reject")}</Button> : null}
          {primary ? <Button size={size} className={grow} busy={busy === `${order.id}:${BUSY[primary] ?? primary}`} onClick={() => press(primary)}>{t(primary === "fulfill" ? (digital ? "orders.action.sendContent" : booking ? "orders.action.completeSession" : LABEL.fulfill) : LABEL[primary])}</Button> : null}
        </div>
      </div>

      {pickup ? <HandoverSheet order={order} open={sheet === "handover" || sheet === "complete"} startWithoutCode={sheet === "complete"} onOpenChange={(o) => !o && setSheet(null)} onDone={onDone} /> : null}

      {L.canReject ? <RejectSheet order={order} open={sheet === "reject"} onOpenChange={(o) => !o && close()} onDone={onDone} /> : null}

      <ConfirmDialog open={sheet === "delivered"} onOpenChange={(o) => !o && close()} title={t("arrange.delivered.title", { id: order.publicId })} description={t("arrange.delivered.body", { name: order.customer.name ?? t("handover.buyerFallback") })} confirmLabel={t("arrange.delivered")} cancelLabel={t("arrange.delivered.keep")} busy={busy === `${order.id}:fulfill`} onConfirm={async () => { const r = await run(order.id, "fulfill", { note: "" }); if (r.ok) { close(); onDone(r.order) } }} />

      <Sheet
        open={sheet === "fulfill"}
        onOpenChange={(o) => !o && close()}
        title={t(digital ? "orders.fulfill.titleDigital" : booking ? "orders.fulfill.titleBooking" : "orders.fulfill.title")}
        description={t(digital ? "orders.fulfill.bodyDigital" : "orders.fulfill.body")}
        footer={
          <>
            <Button variant="secondary" size="lg" onClick={close} disabled={busy !== null}>{t("action.cancel")}</Button>
            <Button size="lg" onClick={fulfill} busy={busy === `${order.id}:fulfill`}>{t(digital ? "orders.action.sendContent" : booking ? "orders.action.completeSession" : "orders.fulfill.confirm")}</Button>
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
