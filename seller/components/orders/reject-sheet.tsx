"use client"
import * as React from "react"
import { Button, Field, Input, Sheet, cn } from "@ciuna/ui-web"
import { AlertCircle } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { useOrderAction } from "./use-order-action"
import type { SellerOrder } from "./format"

const WHY = ["stock", "busy", "closing", "range"] as const

/**
 * SellerOrderActions: "Reject this order?" says the customer is refunded in full and sees the reason. The reason is required (3 characters),
 * quick suggestions fill the field, and a reject that is no longer allowed says so inside the sheet. Used by the order card and the order panel.
 */
export function RejectSheet({ order, open, onOpenChange, onDone }: { order: SellerOrder; open: boolean; onOpenChange: (o: boolean) => void; onDone: (o: SellerOrder) => void }) {
  const { t } = useT()
  const { run, busy } = useOrderAction()
  const [reason, setReason] = React.useState("")
  const [touched, setTouched] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  React.useEffect(() => { if (open) { setReason(""); setTouched(false); setError(null) } }, [open])
  const ok = reason.trim().length >= 3
  async function reject() {
    setTouched(true)
    if (!ok) return
    setError(null)
    const r = await run(order.id, "reject", { reason: reason.trim() }, { quietErrors: true })
    if (r.ok) { onOpenChange(false); onDone(r.order) }
    else setError(r.code === "REJECT_NOT_ALLOWED" ? t("orders.reject.cantNow") : r.message)
  }
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("orders.reject.title")}
      description={t("orders.reject.body")}
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={() => onOpenChange(false)} disabled={busy !== null}>{t("action.cancel")}</Button>
          <Button variant="destructive" size="lg" className="sm:flex-1" onClick={reject} disabled={!ok} busy={busy === `${order.id}:reject`}>{t("orders.reject.confirm")}</Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label={t("orders.reject.reason")} error={touched && !ok ? t("errors.REASON_REQUIRED") : null}>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder={t("orders.reject.placeholder")} />
        </Field>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("orders.reject.reason")}>
          {WHY.map((k) => {
            const label = t(k === "busy" ? "orders.reject.chip.busy" : `orders.reject.why.${k}`)
            return <button key={k} type="button" aria-pressed={reason === label} onClick={() => setReason(label)} className={cn("inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", reason === label ? "border-ink bg-ink text-white" : "border-hairline bg-white text-ink hover:bg-plate-quiet")}>{label}</button>
          })}
        </div>
        {error ? <p role="alert" className="flex items-start gap-2 rounded-[14px] bg-destructive-surface px-4 py-2.5 text-[13px] font-semibold text-destructive-text"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />{error}</p> : null}
      </div>
    </Sheet>
  )
}
