"use client"
import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Button, Field, Input, Banner } from "@ciuna/ui-web"
import { BoxedInput, StickyBar } from "@/components/flow/parts"
import { AuthShell } from "@/components/auth-shell"
import { supabase } from "@/lib/supabase"
import { useT } from "@/lib/i18n"

function LoginForm() {
  const { t } = useT()
  const router = useRouter()
  const next = useSearchParams().get("next") || "/"
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) return setError(t("auth.invalid"))
    router.replace(next.startsWith("/") ? next : "/")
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
