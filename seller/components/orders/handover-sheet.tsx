"use client"
import * as React from "react"
import { Button, Field, Sheet, Textarea, cn, useToast } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { useOrderAction } from "./use-order-action"
import type { SellerOrder } from "./format"

// Reasons are stored with the order and read in Office, so they are saved in English whatever language the seller uses.
const REASONS = [
  { key: "lost", saved: "Buyer lost the code" },
  { key: "off", saved: "Buyer's phone is off" },
  { key: "known", saved: "I know this buyer" },
  { key: "other", saved: "" },
] as const
type ReasonKey = (typeof REASONS)[number]["key"]

/**
 * Completes a pickup order: the buyer's 4-digit code, or a reason when they cannot show it. A wrong code never blocks the handover,
 * the reason path is always one tap away. The code is never shown here. `startWithoutCode` opens on the reason step (Complete order after a missed slot).
 */
export function HandoverSheet({ order, open, onOpenChange, onDone, startWithoutCode }: { order: SellerOrder; open: boolean; onOpenChange: (o: boolean) => void; onDone: (o: SellerOrder) => void; startWithoutCode?: boolean }) {
  const { t } = useT()
  const toast = useToast()
  const { run, busy } = useOrderAction()
  const [digits, setDigits] = React.useState(["", "", "", ""])
  const [wrong, setWrong] = React.useState<string | null>(null)
  const [noCode, setNoCode] = React.useState(false)
  const [reason, setReason] = React.useState<ReasonKey | null>(null)
  const [note, setNote] = React.useState("")
  const [touched, setTouched] = React.useState(false)
  const refs = React.useRef<Array<HTMLInputElement | null>>([])
  // Orders placed before codes existed need neither a code nor a reason.
  const codeRequired = order.pickup?.codeRequired !== false
  const buyer = order.customer.name ?? t("handover.buyerFallback")

  React.useEffect(() => {
    if (!open) return
    setDigits(["", "", "", ""]); setWrong(null); setNoCode(!!startWithoutCode); setReason(null); setNote(""); setTouched(false)
  }, [open, startWithoutCode])

  const code = digits.join("")
  const setDigit = (i: number, v: string) => {
    const clean = v.replace(/\D/g, "")
    if (clean.length > 1) {
      // Paste or autofill of several digits fills the boxes from this one.
      const next = [...digits]
      clean.split("").slice(0, 4 - i).forEach((c, k) => { next[i + k] = c })
      setDigits(next); setWrong(null)
      refs.current[Math.min(3, i + clean.length)]?.focus()
      return
    }
    const next = [...digits]; next[i] = clean; setDigits(next); setWrong(null)
    if (clean && i < 3) refs.current[i + 1]?.focus()
  }

  async function submitCode() {
    const r = await run(order.id, "handover", { code }, { quietErrors: true })
    if (r.ok) { onOpenChange(false); onDone(r.order) }
    else if (r.code === "PICKUP_CODE_INVALID") setWrong(t("errors.PICKUP_CODE_INVALID"))
    else toast.show(r.message, "error")
  }
  async function submitReason() {
    setTouched(true)
    const preset = REASONS.find((x) => x.key === reason)
    const text = reason === "other" ? note.trim() : preset?.saved ?? ""
    if (!reason || (reason === "other" && text.length < 3)) return
    const r = await run(order.id, "handover", { reason: text })
    if (r.ok) { onOpenChange(false); onDone(r.order) }
  }
  const busyNow = busy === `${order.id}:handover`

  if (noCode || !codeRequired) {
    return (
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        title={codeRequired ? t("handover.noCode.title") : t("handover.simple.title")}
        description={codeRequired ? t("handover.noCode.body") : t("handover.simple.body", { name: buyer })}
        footer={
          <>
            {codeRequired && !startWithoutCode ? <Button variant="secondary" size="lg" onClick={() => setNoCode(false)} disabled={busyNow}>{t("handover.back")}</Button> : <Button variant="secondary" size="lg" onClick={() => onOpenChange(false)} disabled={busyNow}>{t("action.cancel")}</Button>}
            <Button size="lg" busy={busyNow} onClick={codeRequired ? submitReason : () => run(order.id, "handover").then((r) => { if (r.ok) { onOpenChange(false); onDone(r.order) } })}>{codeRequired ? t("handover.noCode.confirm") : t("handover.confirm")}</Button>
          </>
        }
      >
        {codeRequired ? (
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-semibold text-ink">{t("handover.reason")}</legend>
            {REASONS.map((x) => (
              <label key={x.key} className={cn("flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3.5 text-[15px] has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50", reason === x.key ? "border-primary-border bg-primary-tint text-ink" : "border-input-edge bg-white text-ink")}>
                <input type="radio" name="handover-reason" className="size-4 accent-[var(--color-primary)]" checked={reason === x.key} onChange={() => setReason(x.key)} />
                {t(`handover.reason.${x.key}`)}
              </label>
            ))}
            {touched && !reason ? <p role="alert" className="text-sm text-destructive-text">{t("handover.reason.error")}</p> : null}
            {reason === "other" ? (
              <Field label={t("handover.other.label")} error={touched && note.trim().length < 3 ? t("handover.other.error") : null}>
                <Textarea rows={3} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
              </Field>
            ) : null}
          </fieldset>
        ) : null}
      </Sheet>
    )
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("orders.action.handover")}
      description={t("handover.ask", { name: buyer })}
      footer={
        <>
          <Button variant="ghost" size="lg" onClick={() => setNoCode(true)} disabled={busyNow}>{t("handover.without")}</Button>
          <Button size="lg" busy={busyNow} disabled={code.length < 4} onClick={submitCode}>{t("handover.confirmCode")}</Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="flex justify-center gap-2.5" role="group" aria-label={t("orders.action.handover")}>
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => { refs.current[i] = el }}
              value={d}
              inputMode="numeric"
              autoComplete={i === 0 ? "one-time-code" : "off"}
              autoFocus={i === 0}
              maxLength={4}
              aria-label={t("handover.digit", { n: i + 1 })}
              aria-invalid={wrong ? true : undefined}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setDigit(i, e.target.value)}
              onKeyDown={(e) => { if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus(); if (e.key === "Enter" && code.length === 4) void submitCode() }}
              className={cn("h-16 w-14 rounded-[14px] border bg-white text-center text-[28px] font-bold tabular-nums text-ink outline-none focus-visible:ring-[3px]", wrong ? "border-destructive-text bg-destructive-surface text-destructive-text focus-visible:ring-destructive-text/30" : "border-input-edge focus-visible:border-primary focus-visible:ring-primary/30")}
            />
          ))}
        </div>
        {wrong ? <p role="alert" className="text-center text-sm font-semibold text-destructive-text">{wrong}</p> : <p className="text-center text-sm text-muted">{t("handover.note")}</p>}
      </div>
    </Sheet>
  )
}
