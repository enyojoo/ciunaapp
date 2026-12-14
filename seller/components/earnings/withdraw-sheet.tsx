"use client"
import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Wallet, Plus } from "@ciuna/ui-web"
import { Amount, Banner, Button, Field, Input, Sheet, useToast } from "@ciuna/ui-web"
import { FlagSelect, useCurrencyOptions } from "@/components/flag-select"
import { currencySymbol, formatMoneyDisplay } from "@ciuna/shared"
import { PayRow } from "@/components/money/ui"
import { methodName } from "./data"
import { api, ApiError } from "@/lib/api"
import { invalidate, useQuery } from "@/lib/query"
import { useErrorText, useT } from "@/lib/i18n"
import { amountToInput, debounce, methodsForCurrency, validateAmount, type Balance, type PayoutMethod } from "./logic"

interface Preview { fee: number; net: number; min: number }

export function WithdrawSheet({ open, onOpenChange, balances, minPayout, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; balances: Balance[]; minPayout: Record<string, number>; onDone: () => void }) {
  const { t } = useT()
  const router = useRouter()
  const errText = useErrorText()
  const toast = useToast()
  const methods = useQuery<{ methods: PayoutMethod[] }>(open ? "payout-methods" : null, () => api("/api/merchant/payout-methods"))
  const [currency, setCurrency] = React.useState("")
  const [methodId, setMethodId] = React.useState("")
  const [raw, setRaw] = React.useState("")
  const [preview, setPreview] = React.useState<Preview | null>(null)
  const [previewError, setPreviewError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [touched, setTouched] = React.useState(false)

  const currencyOpts = useCurrencyOptions(balances.map((b) => b.currency))
  const balance = balances.find((b) => b.currency === currency)
  const available = balance?.available ?? 0
  const min = minPayout[currency] ?? 0
  const { verified, unverified } = methodsForCurrency(methods.data?.methods, currency)
  const check = validateAmount(raw, available, min)

  // reset each time the sheet opens, picking the currency with the most available money
  React.useEffect(() => {
    if (!open) return
    const first = balances.find((b) => b.available > 0) ?? balances[0]
    setCurrency(first?.currency ?? "")
    setRaw(""); setPreview(null); setPreviewError(null); setError(null); setTouched(false)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  // keep the chosen method valid for the chosen currency
  React.useEffect(() => {
    if (!verified.some((m) => m.id === methodId)) setMethodId(verified[0]?.id ?? "")
  }, [currency, methods.data]) // eslint-disable-line react-hooks/exhaustive-deps

  const seq = React.useRef(0)
  const fetchPreview = React.useMemo(() => debounce(async (amount: number, cur: string) => {
    const id = ++seq.current
    try {
      const res = await api<Preview>("/api/merchant/payouts", { method: "POST", json: { preview: true, amount, currency: cur } })
      if (id === seq.current) { setPreview(res); setPreviewError(null) }
    } catch (e) {
      if (id === seq.current) { setPreview(null); setPreviewError(errText(e instanceof ApiError ? e.code : undefined)) }
    }
  }, 350), []) // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => {
    if (!open) return
    if (check.amount !== null && !check.error) fetchPreview(check.amount, currency)
    else { fetchPreview.cancel(); seq.current++; setPreview(null); setPreviewError(null) }
    return () => fetchPreview.cancel()
  }, [open, check.amount, check.error, currency, fetchPreview])

  const amountError = touched && check.error ? errText(check.error) : null
  const canSubmit = !check.error && check.amount !== null && Boolean(methodId) && preview !== null

  async function submit() {
    if (!canSubmit || check.amount === null) return
    setBusy(true); setError(null)
    try {
      await api("/api/merchant/payouts", { method: "POST", json: { amount: check.amount, currency, methodId } })
      invalidate("earnings"); invalidate("payouts")
      toast.show(t("earnings.withdraw.success"))
      onOpenChange(false)
      onDone()
    } catch (e) { setError(errText(e instanceof ApiError ? e.code : undefined)) } finally { setBusy(false) }
  }

  const noMethods = methods.data && verified.length === 0

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("earnings.payOut")}
      footer={
        <Button size="lg" className="w-full" onClick={submit} busy={busy} disabled={!canSubmit}>
          {check.amount !== null && !check.error ? t("earnings.withdraw.request", { amount: formatMoneyDisplay(check.amount, currency) }) : t("earnings.withdraw.cta")}
        </Button>
      }
    >
      <div className="space-y-4">
        {balances.length > 1 ? (
          <Field label={t("earnings.withdraw.currency")}>
            <FlagSelect title={t("earnings.withdraw.currency")} value={currency} onChange={(v) => { setCurrency(v); setRaw(""); setTouched(false) }} options={currencyOpts} />
          </Field>
        ) : null}

        <Field label={t("earnings.withdraw.amount")} error={amountError}>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <span aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-semibold text-ink">{currencySymbol(currency)}</span>
              <Input className="pl-9" inputMode="decimal" autoComplete="off" placeholder="0.00" value={raw} onChange={(e) => { setRaw(e.target.value); setTouched(true) }} onBlur={() => setTouched(true)} />
            </div>
            <Button type="button" variant="quiet" onClick={() => { setRaw(amountToInput(available)); setTouched(true) }} disabled={available <= 0}>{t("earnings.withdraw.all")}</Button>
          </div>
        </Field>
        <p className="-mt-2 text-[13px] font-medium text-ink-2">
          {t("earnings.withdraw.available")} <Amount value={available} currency={currency} className="text-[13px]" />
          {min ? <> · {t("earnings.withdraw.min")} <Amount value={min} currency={currency} className="text-[13px]" /></> : null}
        </p>

        <div role="radiogroup" aria-label={t("earnings.withdraw.method")} className="space-y-2.5">
          {verified.map((m) => (
            <PayRow key={m.id} icon={<Wallet />} title={methodName(m, m.label)} meta={m.is_default ? t("earnings.methods.defaultBadge") : t(`earnings.kind.${m.kind}`)} selected={methodId === m.id} onClick={() => setMethodId(m.id)} />
          ))}
          <PayRow icon={<Plus />} title={t("earnings.methods.addPayout")} onClick={() => { onOpenChange(false); router.push("/settings?tab=business&section=payouts") }} />
        </div>
        {noMethods ? (
          <Banner tone="warning" title={unverified.length ? t("earnings.withdraw.unverified.title") : t("earnings.withdraw.none.title", { currency })} action={<Link href="/settings?tab=business&section=payouts" className="text-sm font-semibold underline">{t("earnings.methods.manage")}</Link>}>
            {unverified.length ? t("earnings.withdraw.unverified.body", { names: unverified.map((m) => m.label).join(", ") }) : t("earnings.withdraw.none.body")}
          </Banner>
        ) : unverified.length ? (
          <p className="text-sm text-muted">{t("earnings.withdraw.unverified.note", { names: unverified.map((m) => m.label).join(", ") })}</p>
        ) : null}

        {previewError ? <Banner tone="destructive" title={previewError} /> : null}
        {preview && check.amount !== null ? (
          <dl className="space-y-2 rounded-2xl bg-neutral-surface p-4 text-[15px]">
            <div className="flex justify-between gap-3"><dt className="text-muted">{t("earnings.withdraw.requested")}</dt><dd><Amount value={check.amount} currency={currency} /></dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">{t("earnings.withdraw.fee")}</dt><dd><Amount value={preview.fee} currency={currency} /></dd></div>
            <div className="flex items-baseline justify-between gap-3 border-t border-hairline pt-2"><dt className="font-semibold">{t("earnings.withdraw.receive")}</dt><dd><Amount value={preview.net} currency={currency} size="large" /></dd></div>
          </dl>
        ) : null}
        <p className="text-[13px] font-medium leading-[18px] text-ink-2">{t("earnings.withdraw.timing")}</p>
        {error ? <Banner tone="destructive" title={error} /> : null}
      </div>
    </Sheet>
  )
}
