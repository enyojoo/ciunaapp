"use client"
import * as React from "react"
import { CheckCircle2, MinusCircle, Plus, Store } from "@ciuna/ui-web"
import { Banner, Button, Card, CardBody, CardHeader, ConfirmDialog, EmptyState, Skeleton, Switch, useToast } from "@ciuna/ui-web"
import { ApiError } from "@/lib/api"
import { invalidate, useQuery } from "@/lib/query"
import { useErrorText, useT } from "@/lib/i18n"
import { PickupPointEditor } from "./pickup-point-editor"
import { hoursSummary, listPickupPoints, MAX_POINTS, POINTS_KEY, toSched, updatePickupPoint, type PickupPoint } from "./shared"

/** Pickup points list: summary, Active switch (saves at once) and Edit. Points save through their own API calls, not through the page's Save bar. */
export function PickupPointsSection({ storeTimeZone, onPoints }: { storeTimeZone: string; onPoints?: (points: PickupPoint[]) => void }) {
  const { t, locale } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const q = useQuery<PickupPoint[]>(POINTS_KEY, listPickupPoints)
  const [editing, setEditing] = React.useState<PickupPoint | "new" | null>(null)
  const [off, setOff] = React.useState<PickupPoint | null>(null)
  const [busy, setBusy] = React.useState<string | null>(null)
  const points = q.data
  React.useEffect(() => { if (points) onPoints?.(points) }, [points, onPoints])

  async function setActive(p: PickupPoint, active: boolean) {
    setBusy(p.id)
    try {
      await updatePickupPoint(p.id, { active })
      invalidate(POINTS_KEY)
      toast.show(t(active ? "pickup.toast.on" : "pickup.toast.off", { name: p.name }))
    } catch (e) { toast.show(errText(e instanceof ApiError ? e.code : undefined), "error") } finally { setBusy(null); setOff(null) }
  }

  const add = <Button type="button" className="min-h-12 md:min-h-11" disabled={(points?.length ?? 0) >= MAX_POINTS} onClick={() => setEditing("new")}><Plus />{t("pickup.add")}</Button>
  // The editor gets the point as it was when opened, so a background refresh never reseeds the form while someone types.
  const current = editing && editing !== "new" ? editing : null
  return (
    <Card>
      <CardHeader title={t("pickup.section.title")} description={t("pickup.section.help")} action={points && points.length > 0 ? add : undefined} />
      <CardBody className="space-y-3">
        {q.error && !points ? (
          <Banner tone="destructive" title={errText(q.error.code)} action={<Button type="button" size="sm" variant="secondary" onClick={() => void q.reload()}>{t("action.retry")}</Button>} />
        ) : !points ? (
          <div className="space-y-3" aria-busy="true"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
        ) : points.length === 0 ? (
          <EmptyState icon={<Store />} title={t("pickup.empty.title")} description={t("pickup.empty.body")} action={add} />
        ) : (
          <ul className="space-y-3">
            {points.map((p) => {
              const hours = hoursSummary(toSched(p.schedule), locale)
              return (
                <li key={p.id} className={`rounded-2xl border border-hairline p-4 ${p.active ? "" : "bg-neutral-surface/60"}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold text-ink">{p.name}</p>
                      <p className="text-sm text-muted">{p.address}</p>
                    </div>
                    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${p.active ? "bg-success-surface text-success-text" : "bg-neutral-surface text-neutral-text"}`}>
                      {p.active ? <CheckCircle2 className="size-3.5" aria-hidden /> : <MinusCircle className="size-3.5" aria-hidden />}
                      {t(p.active ? "catalog.fulfilment.active" : "catalog.fulfilment.inactive")}
                    </span>
                  </div>
                  {hours ? (
                    <div className="mt-3 space-y-0.5 text-sm">
                      <p className="text-ink">{hours}</p>
                      <p className="text-muted">{t("pickup.slots.summary", { slot: p.slotMinutes, cap: p.capacity, prep: p.prepMinutes, days: p.daysAhead })}</p>
                    </div>
                  ) : (
                    <p className="mt-3 rounded-xl bg-warning-surface px-3 py-2 text-sm text-warning-text"><span className="font-semibold">{t("pickup.noHours.title")}.</span> {t("pickup.noHours.body")}</p>
                  )}
                  <div className="mt-3 flex min-h-12 items-center justify-between gap-3">
                    <label className="flex items-center gap-3 text-sm font-medium text-ink">
                      <Switch checked={p.active} disabled={busy === p.id} onCheckedChange={(v) => (v ? void setActive(p, true) : setOff(p))} label={`${p.name}: ${t("catalog.fulfilment.active")}`} />
                      {t(p.active ? "catalog.fulfilment.active" : "catalog.fulfilment.inactive")}
                    </label>
                    <Button type="button" variant="secondary" className="min-h-12 md:min-h-11" onClick={() => setEditing(p)}>{t("pickup.edit")}</Button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </CardBody>
      <PickupPointEditor open={editing !== null} point={current} tz={current?.timeZone || storeTimeZone} onClose={() => setEditing(null)} />
      <ConfirmDialog open={off !== null} onOpenChange={(o) => !o && setOff(null)} title={t("pickup.deactivate.title", { name: off?.name ?? "" })} description={`${t("pickup.deactivate.body")}${off?.openOrders ? ` ${t("pickup.openOrders", { count: String(off.openOrders) })}` : ""}`} confirmLabel={t("pickup.deactivate.confirm")} cancelLabel={t("pickup.deactivate.keep")} busy={busy !== null} onConfirm={() => off && void setActive(off, false)} />
    </Card>
  )
}
