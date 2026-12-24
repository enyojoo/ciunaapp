"use client"

import { useCallback, useEffect, useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { api } from "@/components/merchants/merchant-lib"
import { cn } from "@/lib/utils"
import { t } from "@/lib/i18n"

export interface Reason { key: string; label: string; text: string; needs_message?: boolean }

/** The rejection reason templates and the reviewer's choice, shared by product and service review. */
export function useReasons(active: boolean) {
  const [reasons, setReasons] = useState<Reason[]>([])
  const [key, setKey] = useState("")
  const [message, setMessage] = useState("")
  useEffect(() => {
    if (!active || reasons.length) return
    void api<{ reasons: Reason[] }>("/api/admin/listings/reasons").then((r) => { if (r.ok) setReasons(r.data.reasons || []) })
  }, [active, reasons.length])
  const reason = reasons.find((r) => r.key === key)
  const ready = !!reason && (!reason.needs_message || message.trim().length >= 5)
  const reset = useCallback(() => { setKey(""); setMessage("") }, [])
  return { reasons, key, setKey, message, setMessage, reason, ready, reset }
}

export function DecisionFields({ reasons, selected, onSelect, message, onMessage, label }: {
  reasons: Reason[]; selected: string; onSelect: (key: string) => void; message: string; onMessage: (v: string) => void; label: string
}) {
  const reason = reasons.find((r) => r.key === selected)
  return (
    <div className="space-y-3">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("Rejection reason")}>
          {reasons.map((r) => (
            <button key={r.key} type="button" role="radio" aria-checked={selected === r.key} onClick={() => onSelect(r.key)}
              className={cn("min-h-9 rounded-full border px-3.5 py-1 text-left text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring", selected === r.key ? "border-ink bg-ink text-white" : "border-border bg-card text-foreground hover:bg-muted")}>
              {r.label}
            </button>
          ))}
        </div>
      </div>
      {reason && !reason.needs_message ? <p className="rounded-md bg-neutral-surface px-3 py-2 text-xs text-neutral-text">{t("The seller sees: {text}", { text: reason.text })}</p> : null}
      <Textarea value={message} onChange={(e) => onMessage(e.target.value)} rows={2} maxLength={1000} placeholder={reason?.needs_message ? t("Message to the seller (required)") : t("Optional message, added after the reason")} aria-label={t("Message to the seller")} />
    </div>
  )
}
