"use client"
import * as React from "react"
import { Card, CardBody, Field, Select, useToast } from "@ciuna/ui-web"
import { api } from "@/lib/api"
import { useErrorText, useT } from "@/lib/i18n"
import { useQuery } from "@/lib/query"

/** How long a ready order is kept. Customers see the "Collect by" date; with no limit they see none. */
export function PickupHold() {
  const { t } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const q = useQuery<{ available: boolean; days: number | null }>("pickup:hold", () => api("/api/merchant/pickup-hold"))
  const [busy, setBusy] = React.useState(false)
  if (!q.data?.available) return null

  async function save(value: string) {
    setBusy(true)
    try {
      await api("/api/merchant/pickup-hold", { method: "PUT", json: { days: value ? Number(value) : null } })
      await q.reload()
    } catch (e) {
      toast.show(errText((e as { code?: string }).code), "error")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardBody>
        <Field label={t("pickup.hold.label")} hint={t("pickup.hold.hint")}>
          <Select value={String(q.data.days ?? "")} disabled={busy} onChange={(e) => void save(e.target.value)}>
            <option value="">{t("pickup.hold.none")}</option>
            {[1, 2, 3, 5, 7, 14].map((n) => <option key={n} value={n}>{t("pickup.hold.days", { n })}</option>)}
          </Select>
        </Field>
      </CardBody>
    </Card>
  )
}
