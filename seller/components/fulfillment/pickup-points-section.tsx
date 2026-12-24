"use client"
import * as React from "react"
import { Banner, Button, Plus, Skeleton, StatusBadge, cn } from "@ciuna/ui-web"
import { Group, Row } from "@/components/flow/parts"
import { useErrorText, useT } from "@/lib/i18n"
import { useQuery } from "@/lib/query"
import { PickupPointEditor } from "./pickup-point-editor"
import { PickupHold } from "./pickup-hold"
import { useMedia } from "@/hooks/use-media"
import { TableRow, TableShell, td, th } from "@/components/record-table"
import { listPickupPoints, MAX_POINTS, POINTS_KEY, toSched, type PickupPoint, hoursSummary } from "./shared"

/** Pickup points group: one row per point (address, name and slot rules, Live or Off) and Add pickup point. A row opens the editor; points save through their own API calls, not through the page's Save bar. */
export function PickupPointsSection({ storeTimeZone, onPoints }: { storeTimeZone: string; onPoints?: (points: PickupPoint[]) => void }) {
  const { t, locale } = useT()
  const errText = useErrorText()
  const q = useQuery<PickupPoint[]>(POINTS_KEY, listPickupPoints)
  const [editing, setEditing] = React.useState<PickupPoint | "new" | null>(null)
  const points = q.data
  // Rows under 768, a table from 768. A point opens in the right-hand sheet.
  const wide = useMedia("(min-width: 768px)")
  const badgeOf = (p: PickupPoint) => <StatusBadge status={p.active ? "live" : "paused"} label={t(p.active ? "pickup.live" : "catalog.fulfilment.inactive")} />
  React.useEffect(() => { if (points) onPoints?.(points) }, [points, onPoints])

  // The editor gets the point as it was when opened, so a background refresh never reseeds the form while someone types.
  const current = editing && editing !== "new" ? editing : null
  return (
    <>
      <PickupHold />
      {wide && points?.length ? (
        <section>
          <h2 className="px-4 pb-2 text-xs font-semibold uppercase leading-4 tracking-[.04em] text-ink-2">{t("pickup.section.title")}</h2>
          <TableShell label={t("pickup.section.title")}>
            <thead>
              <tr>
                <th scope="col" className={th}>{t("pickup.col.point")}</th>
                <th scope="col" className={th}>{t("pickup.col.hours")}</th>
                <th scope="col" className={th}>{t("earnings.payout.statusCol")}</th>
                <th scope="col" className={th}><span className="sr-only">{t("action.edit")}</span></th>
              </tr>
            </thead>
            <tbody>
              {points.map((p) => {
                const hours = hoursSummary(toSched(p.schedule), locale)
                return (
                  <TableRow key={p.id} onOpen={() => setEditing(p)}>
                    <td className={cn(td, "w-1/2")}><p className="font-semibold text-ink">{p.address}</p><p className="text-ink-2">{hours ? t("pickup.row.meta", { name: p.name, slot: p.slotMinutes, cap: p.capacity }) : p.name}</p></td>
                    <td className={cn(td, "w-1/2", !hours && "text-warning-text")}>{hours ?? t("pickup.noHours.title")}</td>
                    <td className={cn(td, "whitespace-nowrap")}>{badgeOf(p)}</td>
                    <td className={td}><Button type="button" size="sm" variant="secondary" onClick={() => setEditing(p)}>{t("action.edit")}</Button></td>
                  </TableRow>
                )
              })}
            </tbody>
          </TableShell>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <p className="px-4 text-[13px] leading-[18px] text-ink-2">{t("pickup.section.help")}</p>
            <Button type="button" variant="secondary" size="sm" onClick={() => setEditing("new")} disabled={points.length >= MAX_POINTS}><Plus aria-hidden />{t("pickup.add")}</Button>
          </div>
        </section>
      ) : (
      <Group title={t("pickup.section.title")} footer={t("pickup.section.help")}>
        {q.error && !points ? (
          <div className="p-3"><Banner tone="destructive" title={errText(q.error.code)} action={<Button type="button" size="sm" variant="secondary" onClick={() => void q.reload()}>{t("action.retry")}</Button>} /></div>
        ) : !points ? (
          <div className="space-y-2 p-3" aria-busy="true"><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
        ) : (
          <>
            {points.map((p) => {
              const hasHours = Boolean(hoursSummary(toSched(p.schedule), locale))
              return (
                <Row
                  key={p.id}
                  icon="pin"
                  title={p.address}
                  meta={hasHours ? t("pickup.row.meta", { name: p.name, slot: p.slotMinutes, cap: p.capacity }) : <span className="text-warning-text">{t("pickup.noHours.title")}</span>}
                  badge={badgeOf(p)}
                  onClick={() => setEditing(p)}
                />
              )
            })}
            <Row icon="plus" title={t("pickup.add")} onClick={() => setEditing("new")} disabled={points.length >= MAX_POINTS} />
          </>
        )}
      </Group>
      )}
      <PickupPointEditor open={editing !== null} point={current} tz={current?.timeZone || storeTimeZone} onClose={() => setEditing(null)} />
    </>
  )
}
