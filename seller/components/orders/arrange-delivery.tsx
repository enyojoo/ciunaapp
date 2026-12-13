"use client"
import * as React from "react"
import { AlertCircle, CheckCircle2, ExternalLink, Phone } from "@ciuna/ui-web"
import { formatMoneyDisplay } from "@ciuna/shared"
import { Button, Card, CardBody, CardHeader, Chip, ConfirmDialog, Field, Input, Select, Textarea, cn } from "@ciuna/ui-web"
import { useSeller } from "@/lib/session"
import { useT } from "@/lib/i18n"
import { useGuideText } from "@/lib/carrier-guides"
import { CURRENCIES } from "@/components/catalog/csv"
import { num } from "@/components/catalog/shared"
import { CarrierGuide, type GuideCarrier } from "./carrier-guide"
import { type DeliveryArrangement, type SellerOrder } from "./format"
import { useOrderAction } from "./use-order-action"

/** What the buyer asked for: address, tap-to-call phone, time window and note. */
export function RequestCard({ order }: { order: SellerOrder }) {
  const { t } = useT()
  const dr = order.deliveryRequest
  if (!dr) return null
  const window = t(`orders.request.window.${["any", "morning", "afternoon", "evening"].includes(dr.window) ? dr.window : "any"}`)
  return (
    <Card>
      <CardHeader title={t("orders.request.title")} />
      <CardBody className="space-y-1.5 text-[15px]">
        <p>{order.delivery.address ?? t("orders.noAddress")}</p>
        {order.customer.phone ? <a href={`tel:${order.customer.phone.replace(/[^\d+]/g, "")}`} className="flex min-h-12 items-center gap-2 rounded-lg text-primary-text underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"><Phone className="size-4" aria-hidden />{order.customer.phone}</a> : null}
        <p className="text-muted">{t("orders.request.windowLine", { window })}</p>
        {dr.note ? <p className="whitespace-pre-wrap text-muted">{t("orders.request.noteLine", { note: dr.note })}</p> : null}
      </CardBody>
    </Card>
  )
}

type Chosen = GuideCarrier | "other"
// Yandex Go and Boxberry are stored by name. "Courier of mine" is stored in the seller's language, since the buyer reads it as plain text.
const NAMES: Record<"yandex" | "boxberry", string> = { yandex: "Yandex Go", boxberry: "Boxberry" }

interface Form { carrier: Chosen | null; other: string; fee: string; currency: string; eta: string; link: string; note: string }

function formOf(a: DeliveryArrangement | null | undefined, currency: string, ownLabels: string[]): Form {
  const base: Form = { carrier: null, other: "", fee: "", currency, eta: "", link: "", note: "" }
  if (!a) return base
  const carrier: Chosen = a.carrier === NAMES.yandex ? "yandex" : a.carrier === NAMES.boxberry ? "boxberry" : ownLabels.includes(a.carrier) ? "own" : "other"
  return { carrier, other: carrier === "other" ? a.carrier : "", fee: a.feeAmount != null ? String(a.feeAmount) : "", currency: a.feeCurrency || currency, eta: a.etaText ?? "", link: a.trackingUrl ?? "", note: a.note ?? "" }
}

/**
 * The seller arranges a carrier outside Ciuna and records it here; the buyer pays the carrier directly. Before sending: the form.
 * After: what the buyer sees, Edit details and Mark delivered. Sending again updates the details and tells the buyer.
 */
export function ArrangeDelivery({ order, onDone }: { order: SellerOrder; onDone: (o: SellerOrder) => void }) {
  const { t, locale } = useT()
  const guide = useGuideText()
  const { merchant } = useSeller()
  const { run, busy } = useOrderAction()
  const arrangement = order.deliveryRequest?.arrangement ?? null
  const currency = order.totals?.currency ?? merchant?.default_currency ?? "RUB"
  const ownLabel = t("arrange.carrier.own")
  const ownLabels = React.useMemo(() => [ownLabel], [ownLabel])
  const [editing, setEditing] = React.useState(false)
  const [form, setForm] = React.useState<Form>(() => formOf(arrangement, currency, ownLabels))
  const [errors, setErrors] = React.useState<Partial<Record<"carrier" | "other" | "fee" | "link", string>>>({})
  const [confirm, setConfirm] = React.useState(false)
  const canArrange = (order.actions as string[]).includes("arrange_delivery")
  const canDeliver = (order.actions as string[]).includes("fulfill")
  const set = (p: Partial<Form>) => setForm((f) => ({ ...f, ...p }))
  const showForm = canArrange && (!arrangement || editing)

  if (!order.deliveryRequest) return null
  if (!arrangement && !canArrange) return null

  async function send() {
    const e: typeof errors = {}
    if (!form.carrier) e.carrier = "CARRIER_REQUIRED"
    else if (form.carrier === "other" && !form.other.trim()) e.other = "CARRIER_NAME_REQUIRED"
    if (form.fee.trim() && !(num(form.fee) >= 0)) e.fee = "DELIVERY_FEE_INVALID"
    if (form.link.trim() && !/^https?:\/\/\S+$/i.test(form.link.trim())) e.link = "TRACKING_URL_INVALID"
    setErrors(e)
    if (Object.keys(e).length) return
    const carrier = form.carrier === "other" ? form.other.trim() : form.carrier === "own" ? ownLabel : NAMES[form.carrier as "yandex" | "boxberry"]
    const r = await run(order.id, "arrange_delivery", {
      carrier,
      ...(form.fee.trim() ? { feeAmount: num(form.fee), feeCurrency: form.currency } : {}),
      ...(form.eta.trim() ? { etaText: form.eta.trim() } : {}),
      ...(form.link.trim() ? { trackingUrl: form.link.trim() } : {}),
      ...(form.note.trim() ? { note: form.note.trim() } : {}),
    })
    if (r.ok) { setEditing(false); onDone(r.order) }
  }
  async function deliver() {
    const r = await run(order.id, "fulfill")
    if (r.ok) { setConfirm(false); onDone(r.order) }
  }
  const err = (k: keyof typeof errors) => (errors[k] ? t(`errors.${errors[k]}`) : null)

  const chips: Array<{ key: Chosen; label: string }> = [
    { key: "yandex", label: guide("guide.carrier.yandex") },
    { key: "boxberry", label: guide("guide.carrier.boxberry") },
    { key: "own", label: ownLabel },
    { key: "other", label: t("arrange.carrier.other") },
  ]

  if (showForm) {
    return (
      <Card id="arrange-delivery">
        <CardHeader title={editing ? t("arrange.editing") : t("arrange.title")} description={editing ? t("arrange.editing.hint") : t("arrange.help")} />
        <CardBody className="space-y-4">
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold text-ink">{t("arrange.carrier")}</legend>
            <div className="flex flex-wrap gap-2">
              {chips.map((c) => <Chip key={c.key} selected={form.carrier === c.key} onClick={() => set({ carrier: c.key })}>{c.label}</Chip>)}
            </div>
            {errors.carrier ? <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-sm text-destructive-text"><AlertCircle className="size-4" aria-hidden />{err("carrier")}</p> : null}
          </fieldset>
          {form.carrier === "other" ? <Field label={t("arrange.carrier.name")} required error={err("other")}><Input className="h-12 md:h-11" maxLength={80} value={form.other} onChange={(e) => set({ other: e.target.value })} /></Field> : null}
          <div className="grid grid-cols-[1fr_7rem] gap-3">
            <Field label={`${t("arrange.cost")} (${t("arrange.optional")})`} hint={t("arrange.cost.hint")} error={err("fee")}><Input className="h-12 md:h-11" inputMode="decimal" value={form.fee} onChange={(e) => set({ fee: e.target.value })} /></Field>
            <Field label={t("catalog.field.currency")}>
              <Select className="h-12 md:h-11" value={form.currency} onChange={(e) => set({ currency: e.target.value })}>
                {(CURRENCIES.includes(form.currency) ? CURRENCIES : [form.currency, ...CURRENCIES]).map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </Field>
          </div>
          <Field label={t("arrange.eta")} hint={t("arrange.eta.hint")}><Input className="h-12 md:h-11" maxLength={120} value={form.eta} onChange={(e) => set({ eta: e.target.value })} /></Field>
          <Field label={`${t("arrange.link")} (${t("arrange.optional")})`} hint={t("arrange.link.hint")} error={err("link")}><Input className="h-12 md:h-11" inputMode="url" placeholder="https://" value={form.link} onChange={(e) => set({ link: e.target.value })} /></Field>
          <Field label={`${t("arrange.note")} (${t("arrange.optional")})`}><Textarea rows={3} maxLength={500} value={form.note} onChange={(e) => set({ note: e.target.value })} /></Field>
          {form.carrier && form.carrier !== "other" ? <CarrierGuide carrier={form.carrier} /> : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {editing ? <Button type="button" variant="secondary" size="lg" disabled={busy !== null} onClick={() => { setEditing(false); setErrors({}); setForm(formOf(arrangement, currency, ownLabels)) }}>{t("action.cancel")}</Button> : null}
            <Button type="button" size="lg" busy={busy === `${order.id}:arrange_delivery`} onClick={send}>{editing ? t("arrange.update") : t("arrange.send")}</Button>
          </div>
        </CardBody>
      </Card>
    )
  }

  if (!arrangement) return null
  const sentAt = arrangement.arrangedAt ? new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(new Date(arrangement.arrangedAt)) : null
  return (
    <Card id="arrange-delivery">
      <CardHeader title={t("arrange.title")} action={<Chip tone="success" icon={<CheckCircle2 aria-hidden />}>{t("arrange.sent")}</Chip>} description={sentAt ? t("arrange.sentAt", { time: sentAt }) : undefined} />
      <CardBody className="space-y-4">
        <div className="rounded-2xl bg-neutral-surface p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("arrange.buyerSees")}</p>
          <p className="mt-2 text-[15px] font-semibold text-ink">{t("arrange.seen.title", { carrier: arrangement.carrier })}</p>
          {arrangement.etaText ? <p className="text-[15px] text-ink">{t("arrange.seen.eta", { eta: arrangement.etaText })}</p> : null}
          {arrangement.feeAmount != null && arrangement.feeCurrency ? <p className="text-[15px] text-ink">{t("arrange.seen.cost", { amount: formatMoneyDisplay(arrangement.feeAmount, arrangement.feeCurrency) })}</p> : null}
          {arrangement.note ? <p className="mt-1 whitespace-pre-wrap text-[15px] text-muted">{arrangement.note}</p> : null}
          {arrangement.trackingUrl ? <a href={arrangement.trackingUrl} target="_blank" rel="noopener noreferrer" className={cn("mt-2 inline-flex min-h-12 items-center gap-1.5 text-[15px] font-semibold text-primary-text underline-offset-4 hover:underline")}><ExternalLink className="size-4" aria-hidden />{t("arrange.seen.track")}</a> : null}
        </div>
        {canArrange || canDeliver ? (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {canArrange ? <Button type="button" variant="secondary" size="lg" onClick={() => { setForm(formOf(arrangement, currency, ownLabels)); setErrors({}); setEditing(true) }}>{t("arrange.edit")}</Button> : null}
            {canDeliver ? <Button type="button" size="lg" onClick={() => setConfirm(true)}>{t("arrange.delivered")}</Button> : null}
          </div>
        ) : null}
      </CardBody>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={t("arrange.delivered.title", { id: order.publicId })} description={t("arrange.delivered.body", { name: order.customer.name ?? t("handover.buyerFallback") })} confirmLabel={t("arrange.delivered")} cancelLabel={t("arrange.delivered.keep")} busy={busy === `${order.id}:fulfill`} onConfirm={deliver} />
    </Card>
  )
}
