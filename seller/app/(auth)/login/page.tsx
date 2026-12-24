"use client"
import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Button, Field, Input, Banner } from "@ciuna/ui-web"
import { BoxedInput, StickyBar } from "@/components/flow/parts"
import { AuthShell } from "@/components/auth-shell"
import { supabase } from "@/lib/supabase"
import { useT } from "@/lib/i18n"
import { CodeForm } from "@/components/two-step/code-form"
import { needsCode, verifiedFactorId, verifyCode } from "@/lib/two-step"

function LoginForm() {
  const { t } = useT()
  const router = useRouter()
  const params = useSearchParams()
  const next = params.get("next") || "/"
  const stepParam = params.get("step")
  // Set once the password was accepted but the account also asks for an authenticator code.
  const [factorId, setFactorId] = React.useState<string | null>(null)
  const goOn = React.useCallback(() => router.replace(next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/"), [next, router])
  const askCode = React.useCallback(async () => {
    const factor = await verifiedFactorId().catch(() => null)
    if (factor) setFactorId(factor)
    return Boolean(factor)
  }, [])
  React.useEffect(() => {
    if (stepParam !== "code") return
    void needsCode().then((yes) => { if (yes) void askCode() })
  }, [stepParam, askCode])
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) { setBusy(false); return setError(t("auth.invalid")) }
    const asked = (await needsCode()) && (await askCode())
    setBusy(false)
    if (!asked) goOn()
  }

  async function submitCode(code: string) {
    if (!factorId) return
    setBusy(true); setError(null)
    const ok = await verifyCode(factorId, code)
    setBusy(false)
    if (ok) goOn()
    else setError(t("twoStep.code.wrong"))
  }

  if (factorId) {
    return (
      <AuthShell title={t("twoStep.signin.title")} subtitle={t("twoStep.signin.subtitle")}>
        <CodeForm label={t("twoStep.code.label")} submitLabel={t("auth.login.cta")} error={error} busy={busy} onSubmit={(c) => void submitCode(c)} />
        <Button variant="ghost" className="mt-2 w-full" onClick={() => { void supabase.auth.signOut({ scope: "local" }); setFactorId(null); setPassword(""); setError(null) }}>{t("twoStep.signin.other")}</Button>
        <p className="mt-3 text-center text-[13px] leading-[18px] text-ink-2">{t("twoStep.signin.lost")}</p>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title={t("auth.signin.title")}
      subtitle={t("auth.signin.subtitle")}
      bar={<StickyBar stack note={t("auth.new")}><Button asChild size="lg" variant="secondary"><Link href="/register">{t("auth.partner.cta")}</Link></Button></StickyBar>}
    >
      <form onSubmit={submit} className="flex flex-col gap-3.5" noValidate>
        {error ? <Banner tone="destructive" title={error} /> : null}
        <Field label={t("auth.email")}><Input type="email" autoComplete="email" inputMode="email" placeholder={t("auth.email.ph")} value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
        <Field label={t("auth.password")}><BoxedInput icon="lock" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
        <Button type="submit" size="lg" className="w-full" busy={busy} disabled={!email || !password}>{t("auth.login.cta")}</Button>
        <Button asChild variant="ghost" className="w-full"><Link href="/forgot">{t("auth.forgot.link")}</Link></Button>
      </form>
    </AuthShell>
  )
}

export default function LoginPage() {
  return <React.Suspense><LoginForm /></React.Suspense>
}
