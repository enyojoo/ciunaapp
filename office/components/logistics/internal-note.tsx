"use client"

import { t } from "@/lib/i18n"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { api, jsonBody } from "@/components/merchants/merchant-lib"
import { ErrorBanner } from "@/components/finance/finance-ui"

const MAX = 1000

/** An internal note on an order. Neither the buyer nor the seller sees it; it appears in this order's timeline with who wrote it. */
export function InternalNote({ orderId, onAdded }: { orderId: string; onAdded?: () => void }) {
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  async function add() {
    setBusy(true)
    setError(null)
    setSaved(false)
    const r = await api(`/api/admin/marketplace/orders/${orderId}/note`, jsonBody("POST", { text }))
    setBusy(false)
    if (!r.ok) return setError(r.error)
    setText("")
    setSaved(true)
    onAdded?.()
  }

  return (
    <div className="space-y-2">
      <label htmlFor={`note-${orderId}`} className="text-xs font-medium text-muted-foreground">{t("Internal note (only Office sees it)")}</label>
      <Textarea id={`note-${orderId}`} rows={2} maxLength={MAX} value={text} onChange={(e) => { setText(e.target.value); setSaved(false) }} placeholder={t("What you found or agreed, for whoever looks at this order next")} />
      {error && <ErrorBanner message={error} />}
      <div className="flex items-center gap-3">
        <Button size="sm" variant="outline" disabled={busy || !text.trim()} onClick={add}>{busy ? t("Adding...") : t("Add note")}</Button>
        <span className="text-xs tabular-nums text-muted-foreground">{text.length}/{MAX}</span>
        {saved && <span role="status" className="text-xs text-success-text">{t("Note added.")}</span>}
      </div>
    </div>
  )
}
