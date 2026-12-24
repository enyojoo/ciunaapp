"use client"
import * as React from "react"
import { Button, Sheet } from "@ciuna/ui-web"
import { CodeForm } from "@/components/two-step/code-form"
import { api, ApiError } from "@/lib/api"
import { useErrorText, useT } from "@/lib/i18n"

/** Payout changes need the code emailed to the business owner. `onConfirm` makes the change and throws if it is refused. */
export function PayoutCodeSheet({ open, onOpenChange, onConfirm }: { open: boolean; onOpenChange: (o: boolean) => void; onConfirm: (code: string) => Promise<void> }) {
  const { t } = useT()
  const errText = useErrorText()
  const [sentTo, setSentTo] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [attempt, setAttempt] = React.useState(0)

  const send = React.useCallback(async () => {
    setError(null)
    try {
      const r = await api<{ sentTo: string }>("/api/merchant/payout-methods/code", { method: "POST", json: {} })
      setSentTo(r.sentTo); setAttempt((n) => n + 1)
    } catch (e) { setError(errText(e instanceof ApiError ? e.code : undefined)) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const sent = React.useRef(false)
  React.useEffect(() => {
    if (!open) { sent.current = false; setError(null); return }
    if (!sent.current) { sent.current = true; void send() }
  }, [open, send])

  async function confirm(code: string) {
    setBusy(true); setError(null)
    try { await onConfirm(code); onOpenChange(false) } catch (e) { setError(errText(e instanceof ApiError ? e.code : undefined)) } finally { setBusy(false) }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("payoutCode.title")}>
      <div className="space-y-3">
        <p className="text-sm text-ink-2">{sentTo ? t("payoutCode.sent", { email: sentTo }) : t("payoutCode.body")}</p>
        <CodeForm key={attempt} label={t("payoutCode.label")} submitLabel={t("payoutCode.confirm")} error={error} busy={busy} onSubmit={(c) => void confirm(c)} />
        <Button variant="ghost" className="w-full" onClick={() => void send()} disabled={busy}>{t("payoutCode.resend")}</Button>
      </div>
    </Sheet>
  )
}
