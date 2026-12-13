"use client"
import * as React from "react"
import { AlertCircle, Clock, Icon, MapPin, MessageSquare, Truck, UserRound } from "@ciuna/ui-web"
import { formatMoneyDisplay } from "@ciuna/shared"
import { Button, Chip, ConfirmDialog, Field, Input } from "@ciuna/ui-web"
import { FlagSelect, useCurrencyOptions } from "@/components/flag-select"
import { useSeller } from "@/lib/session"
import { useT } from "@/lib/i18n"
import { useGuideText } from "@/lib/carrier-guides"
import { CURRENCIES } from "@/components/catalog/csv"
import { num } from "@/components/catalog/shared"
import { CarrierGuideSheet, type GuideCarrier } from "./carrier-guide"
import { Group, Row } from "./detail-parts"
import { type DeliveryArrangement, type SellerOrder } from "./format"
import { useOrderAction } from "./use-order-action"

/** What the buyer asked for: address, tap-to-call phone, time window and note. */
export function RequestCard({ order }: { order: SellerOrder }) {
  const { t } = useT()
  const dr = order.deliveryRequest
  if (!dr) return null
  const window = t(`orders.request.window.${["any", "morning", "afternoon", "evening"].includes(dr.window) ? dr.window : "any"}`)
  const phone = order.customer.phone
  return (
    <Group title={t("arrange.asked")}>
      <Row icon={<MapPin aria-hidden />} title={order.delivery.address ?? t("orders.noAddress")} />
      <Row icon={<Clock aria-hidden />} title={window} />
      {phone || order.customer.name ? <Row icon={<UserRound aria-hidden />} title={`${order.customer.name ?? t("orders.customer.unknown")}${phone ? ` · ${phone}` : ""}`} meta={phone ? t("orders.tapToCall") : undefined} href={phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : undefined} /> : null}
      {dr.note ? <Row icon={<MessageSquare aria-hidden />} title={<span className="font-medium">{dr.note}</span>} /> : null}
    </Group>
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
  const currencyOpts = useCurrencyOptions(CURRENCIES.includes(form.currency) ? CURRENCIES : [form.currency, ...CURRENCIES])
  const [errors, setErrors] = React.useState<Partial<Record<"carrier" | "other" | "fee" | "link", string>>>({})
  const [confirm, setConfirm] = React.useState(false)
  const [guideOpen, setGuideOpen] = React.useState(false)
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
      <section id="arrange-delivery" className="space-y-3.5">
        <div>
          <h2 className="text-lg font-[650] leading-6 text-ink">{editing ? t("arrange.editing") : t("arrange.title")}</h2>
          <p className="mt-0.5 text-[13px] font-medium leading-[18px] text-ink-2">{editing ? t("arrange.editing.hint") : t("arrange.help")}</p>
        </div>
        <fieldset>
          <legend className="mb-2 text-xs font-semibold uppercase leading-4 tracking-[.04em] text-ink-2">{t("arrange.carrier")}</legend>
          <div className="flex flex-wrap gap-2">
            {chips.map((c) => <Chip key={c.key} selected={form.carrier === c.key} onClick={() => set({ carrier: c.key })}>{c.label}</Chip>)}
          </div>
          {errors.carrier ? <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-sm text-destructive-text"><AlertCircle className="size-4" aria-hidden />{err("carrier")}</p> : null}
        </fieldset>
        {form.carrier === "other" ? <Field label={t("arrange.carrier.name")} required error={err("other")}><Input maxLength={80} value={form.other} onChange={(e) => set({ other: e.target.value })} /></Field> : null}
        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <Field label={`${t("arrange.cost")} (${t("arrange.optional")})`} hint={t("arrange.cost.hint")} error={err("fee")}><Input inputMode="decimal" value={form.fee} onChange={(e) => set({ fee: e.target.value })} /></Field>
          <Field label={t("catalog.field.currency")}>
            <FlagSelect title={t("catalog.field.currency")} value={form.currency} onChange={(v) => set({ currency: v })} options={currencyOpts} />
          </Field>
        </div>
        <Field label={t("arrange.eta")}><Input maxLength={120} placeholder={t("arrange.eta.placeholder")} value={form.eta} onChange={(e) => set({ eta: e.target.value })} /></Field>
        <Field label={t("arrange.link")} error={err("link")}><Input inputMode="url" placeholder="https://" value={form.link} onChange={(e) => set({ link: e.target.value })} /></Field>
        <Field label={t("arrange.note.buyer")}><Input maxLength={500} placeholder={t("arrange.note.placeholder")} value={form.note} onChange={(e) => set({ note: e.target.value })} /></Field>
        <div className="flex flex-wrap gap-2 pt-1">
          <Button type="button" variant="secondary" size="lg" onClick={() => setGuideOpen(true)}>{t("arrange.guide")}</Button>
          {editing ? <Button type="button" variant="secondary" size="lg" disabled={busy !== null} onClick={() => { setEditing(false); setErrors({}); setForm(formOf(arrangement, currency, ownLabels)) }}>{t("action.cancel")}</Button> : null}
          <Button type="button" size="lg" className="min-w-0 flex-1" busy={busy === `${order.id}:arrange_delivery`} onClick={send}>{editing ? t("arrange.update") : t("arrange.send")}</Button>
        </div>
        <CarrierGuideSheet open={guideOpen} onOpenChange={setGuideOpen} />
      </section>
    )
  }

  if (!arrangement) return null
  const heroLine = [
    arrangement.feeAmount != null && arrangement.feeCurrency ? t("arrange.hero.cost", { amount: formatMoneyDisplay(arrangement.feeAmount, arrangement.feeCurrency) }) : null,
    arrangement.etaText ? t("arrange.seen.eta", { eta: arrangement.etaText }) : null,
  ].filter(Boolean).join(" · ")
  const host = (() => { try { return arrangement.trackingUrl ? new URL(arrangement.trackingUrl).host + "/···" : null } catch { return arrangement.trackingUrl } })()
  return (
    <section id="arrange-delivery" className="space-y-3.5">
      <div className="rounded-[28px] bg-[#171A22] p-5 text-white">
        <p className="mb-2 text-xs font-semibold uppercase leading-4 tracking-[.04em] text-[#C5CAD6]">{t("arrange.arranged")}</p>
        <p className="text-2xl font-bold leading-[30px]">{arrangement.carrier}</p>
        {heroLine ? <p className="mt-1.5 text-sm text-[#C5CAD6]">{heroLine}</p> : null}
        {arrangement.note ? <p className="mt-1.5 whitespace-pre-wrap text-sm text-[#C5CAD6]">{arrangement.note}</p> : null}
      </div>
      {arrangement.trackingUrl || canArrange ? (
        <Group>
          {arrangement.trackingUrl ? <Row icon={<Truck aria-hidden />} title={t("arrange.link")} meta={host} href={arrangement.trackingUrl} external /> : null}
          {canArrange ? <Row icon={<Icon name="edit" size={20} />} title={t("arrange.edit")} onClick={() => { setForm(formOf(arrangement, currency, ownLabels)); setErrors({}); setEditing(true) }} /> : null}
        </Group>
      ) : null}
      {canDeliver ? <Button type="button" size="lg" className="w-full" onClick={() => setConfirm(true)}>{t("arrange.delivered")}</Button> : null}
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={t("arrange.delivered.title", { id: order.publicId })} description={t("arrange.delivered.body", { name: order.customer.name ?? t("handover.buyerFallback") })} confirmLabel={t("arrange.delivered")} cancelLabel={t("arrange.delivered.keep")} busy={busy === `${order.id}:fulfill`} onConfirm={deliver} />
    </section>
  )
}
