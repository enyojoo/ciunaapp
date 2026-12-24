"use client"

import { useCallback, useEffect, useState } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { CodeForm } from "@/components/auth/code-form"
import { PageHeader } from "@/components/office/page-header"
import { Panel } from "@/components/office/panel"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { StatusBadge } from "@/components/ui/status-badge"
import { officeFetch } from "@/lib/api-client"
import { removeFactor, startEnrolment, verifiedFactorId, verifyCode } from "@/lib/two-step"
import { t } from "@/lib/i18n"

type State =
  | { step: "loading" | "failed" | "off" }
  | { step: "on" | "removing"; factorId: string }
  | { step: "enrol"; factorId: string; qr: string; secret: string }

/** A staff member's own two-step sign-in (OfficeAuth card). Optional: nobody is made to set it up. */
export default function SecurityPage() {
  const [state, setState] = useState<State>({ step: "loading" })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setState({ step: "loading" })
    try {
      const factorId = await verifiedFactorId()
      setState(factorId ? { step: "on", factorId } : { step: "off" })
    } catch {
      setState({ step: "failed" })
    }
  }, [])
  useEffect(() => { void load() }, [load])

  // The change is already made with the sign-in service; this only writes it to the audit log.
  const record = (enabled: boolean) => officeFetch("/api/admin/security", { method: "POST", body: JSON.stringify({ enabled }) }).catch(() => {})

  const start = async () => {
    setBusy(true); setError(null)
    try {
      setState({ step: "enrol", ...(await startEnrolment()) })
    } catch {
      setError(t("Could not start the setup. Try again."))
    }
    setBusy(false)
  }

  const submit = async (code: string) => {
    if (state.step !== "enrol" && state.step !== "removing") return
    setBusy(true); setError(null)
    const ok = await verifyCode(state.factorId, code)
    if (!ok) {
      setBusy(false)
      return setError(t("That code did not work. Check the newest code in your app."))
    }
    if (state.step === "removing") {
      if (!(await removeFactor(state.factorId))) {
        setBusy(false)
        return setError(t("Could not remove the authenticator. Try again."))
      }
      await record(false)
    } else {
      await record(true)
    }
    setBusy(false)
    await load()
  }

  const on = state.step === "on" || state.step === "removing"

  return (
    <OfficeDashboardLayout>
      <div className="mx-auto max-w-md space-y-4">
        <PageHeader title={t("Two-step sign-in")} />
        <Panel>
          {state.step === "loading" ? <Skeleton className="h-28" /> : state.step === "failed" ? (
            <div className="space-y-3">
              <p role="alert" className="text-sm text-destructive-text">{t("Could not load your sign-in settings.")}</p>
              <Button variant="outline" onClick={() => void load()}>{t("Retry")}</Button>
            </div>
          ) : (
            <div className="space-y-4">
              <StatusBadge tone={on ? "success" : "neutral"}>{on ? t("On##twostep") : t("Off##twostep")}</StatusBadge>
              <p className="text-sm text-muted-foreground">
                {on ? t("Signing in to Office asks for your password and then a code from your authenticator app.") : t("Add a second step: after your password, Office asks for a code from an authenticator app on your phone.")}
              </p>

              {state.step === "off" ? (
                <>
                  {error ? <p role="alert" className="text-sm text-destructive-text">{error}</p> : null}
                  <Button size="lg" className="w-full" disabled={busy} onClick={() => void start()}>{t("Set up authenticator")}</Button>
                </>
              ) : null}

              {state.step === "enrol" ? (
                <div className="space-y-4">
                  <p className="text-sm">{t("Scan this with your authenticator app, then enter the code it shows.")}</p>
                  {/* A data URI from Supabase, so next/image has nothing to optimise. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={state.qr} alt={t("QR code for the authenticator app")} className="mx-auto size-48 rounded-2xl bg-white p-2" />
                  <p className="text-center text-[13px] text-muted-foreground">{t("Cannot scan? Type this key into the app:")}<br /><code className="select-all break-all font-semibold text-foreground">{state.secret}</code></p>
                  <CodeForm submitLabel={t("Turn on")} error={error} busy={busy} onSubmit={(c) => void submit(c)} />
                  <Button variant="ghost" className="w-full" onClick={() => { setError(null); setState({ step: "off" }) }}>{t("Cancel")}</Button>
                  <p className="text-[13px] text-muted-foreground">{t("If you lose the phone, you cannot sign in until the authenticator is removed from your account by whoever manages the Ciuna database.")}</p>
                </div>
              ) : null}

              {state.step === "on" ? (
                <Button variant="outline" className="w-full text-destructive-text hover:text-destructive-text" onClick={() => { setError(null); setState({ step: "removing", factorId: state.factorId }) }}>{t("Remove authenticator")}</Button>
              ) : null}

              {state.step === "removing" ? (
                <div className="space-y-3">
                  <p className="text-sm">{t("Enter a current code to remove the authenticator. Signing in will then need only your password.")}</p>
                  <CodeForm destructive submitLabel={t("Remove authenticator")} error={error} busy={busy} onSubmit={(c) => void submit(c)} />
                  <Button variant="ghost" className="w-full" onClick={() => { setError(null); setState({ step: "on", factorId: state.factorId }) }}>{t("Keep it")}</Button>
                </div>
              ) : null}
            </div>
          )}
        </Panel>
      </div>
    </OfficeDashboardLayout>
  )
}
