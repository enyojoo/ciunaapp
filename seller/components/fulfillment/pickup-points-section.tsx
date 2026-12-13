"use client"
import * as React from "react"
import { Banner, Button, Skeleton, StatusBadge } from "@ciuna/ui-web"
import { Group, Row } from "@/components/flow/parts"
import { useErrorText, useT } from "@/lib/i18n"
import { useQuery } from "@/lib/query"
import { PickupPointEditor } from "./pickup-point-editor"
import { listPickupPoints, MAX_POINTS, POINTS_KEY, toSched, type PickupPoint, hoursSummary } from "./shared"

/** Pickup points group: one row per point (address, name and slot rules, Live or Off) and Add pickup point. A row opens the editor; points save through their own API calls, not through the page's Save bar. */
export function PickupPointsSection({ storeTimeZone, onPoints }: { storeTimeZone: string; onPoints?: (points: PickupPoint[]) => void }) {
  const { t, locale } = useT()
  const errText = useErrorText()
  const q = useQuery<PickupPoint[]>(POINTS_KEY, listPickupPoints)
  const [editing, setEditing] = React.useState<PickupPoint | "new" | null>(null)
  const points = q.data
  React.useEffect(() => { if (points) onPoints?.(points) }, [points, onPoints])

  // The editor gets the point as it was when opened, so a background refresh never reseeds the form while someone types.
  const current = editing && editing !== "new" ? editing : null
  return (
    <>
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
                  badge={<StatusBadge status={p.active ? "live" : "paused"} label={t(p.active ? "pickup.live" : "catalog.fulfilment.inactive")} />}
                  onClick={() => setEditing(p)}
                />
              )
            })}
            <Row icon="plus" title={t("pickup.add")} onClick={() => setEditing("new")} disabled={points.length >= MAX_POINTS} />
          </>
        )}
      </Group>
      <PickupPointEditor open={editing !== null} point={current} tz={current?.timeZone || storeTimeZone} onClose={() => setEditing(null)} />
    </>
  )
}
