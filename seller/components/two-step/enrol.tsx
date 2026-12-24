"use client"
import * as React from "react"
import { Banner, Skeleton } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { startEnrolment, verifyCode } from "@/lib/two-step"
import { CodeForm } from "./code-form"

/** Scan, type the first code, done. */
export function EnrolTwoStep({ onDone }: { onDone: () => void }) {
  const { t } = useT()
  const [setup, setSetup] = React.useState<Awaited<ReturnType<typeof startEnrolment>> | null>(null)
  const [failed, setFailed] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)
  const started = React.useRef(false)

  React.useEffect(() => {
    if (started.current) return
    started.current = true
    startEnrolment().then(setSetup).catch(() => setFailed(true))
  }, [])

  async function submit(code: string) {
    if (!setup) return
    setBusy(true); setError(null)
    const ok = await verifyCode(setup.factorId, code)
    setBusy(false)
    if (ok) onDone()
    else setError(t("twoStep.code.wrong"))
  }

  if (failed) return <Banner tone="destructive" title={t("twoStep.setup.failed")} />
  if (!setup) return <Skeleton className="h-64" />
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-2">{t("twoStep.setup.scan")}</p>
      {/* A data URI from Supabase, so next/image has nothing to optimise. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={setup.qr} alt={t("twoStep.setup.qrAlt")} className="mx-auto size-48 rounded-2xl bg-white p-2" />
      <p className="text-center text-[13px] text-ink-2">{t("twoStep.setup.manual")}<br /><code className="select-all break-all font-semibold text-ink">{setup.secret}</code></p>
      <CodeForm label={t("twoStep.code.label")} submitLabel={t("twoStep.setup.confirm")} error={error} busy={busy} onSubmit={(c) => void submit(c)} />
      <p className="text-[13px] leading-[18px] text-ink-2">{t("twoStep.setup.recovery")}</p>
    </div>
  )
}
