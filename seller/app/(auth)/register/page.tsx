"use client"
import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button, Field, Input, Banner } from "@ciuna/ui-web"
import { BoxedInput, StickyBar } from "@/components/flow/parts"
import { AuthShell } from "@/components/auth-shell"
import { supabase } from "@/lib/supabase"
import { useT } from "@/lib/i18n"

export default function RegisterPage() {
  const { t } = useT()
  const router = useRouter()
  const [f, setF] = React.useState({ name: "", email: "", phone: "", password: "" })
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [sent, setSent] = React.useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((p) => ({ ...p, [k]: e.target.value }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (f.password.length < 8) return setError(t("auth.passwordShort"))
    setBusy(true)
    setError(null)
    const [firstName, ...rest] = f.name.trim().split(/\s+/)
    const lastName = rest.join(" ")
    const phone = f.phone.trim() ? (f.phone.trim().startsWith("+") ? f.phone.trim() : `+7 ${f.phone.trim()}`) : undefined
    const { data, error } = await supabase.auth.signUp({
      email: f.email.trim(),
      password: f.password,
      options: { data: { name: f.name.trim(), full_name: f.name.trim(), first_name: firstName, last_name: lastName, ...(phone ? { phone } : {}) }, emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined },
    })
    setBusy(false)
    if (error) return setError(/registered|exists/i.test(error.message) ? t("auth.exists") : t("errors.generic"))
    if (data.session) router.replace("/onboarding")
    else setSent(true)
  }

  if (sent)
    return (
      <AuthShell title={t("auth.checkEmail.title")} subtitle={t("auth.checkEmail.body", { email: f.email })} back="/register">
        <Button asChild size="lg" className="w-full"><Link href="/login">{t("auth.login.cta")}</Link></Button>
      </AuthShell>
    )

  return (
    <AuthShell
      title={t("auth.partner.title")}
      subtitle={t("auth.partner.subtitle")}
      back="/login"
      bar={<StickyBar note={t("auth.partner.terms")}><Button type="submit" form="register-form" size="lg" busy={busy} disabled={!f.name.trim() || !f.email || !f.password}>{t("action.continue")}</Button></StickyBar>}
    >
      <form id="register-form" onSubmit={submit} className="flex flex-col gap-3.5" noValidate>
        {error ? <Banner tone="destructive" title={error} /> : null}
        <Field label={t("auth.name")}><Input autoComplete="name" placeholder={t("auth.name.ph")} value={f.name} onChange={set("name")} required /></Field>
        <Field label={t("auth.email")}><Input type="email" autoComplete="email" inputMode="email" placeholder={t("auth.email.ph")} value={f.email} onChange={set("email")} required /></Field>
        <Field label={t("auth.phone")}><BoxedInput prefix="+7" type="tel" autoComplete="tel-national" inputMode="tel" placeholder="900 123-45-67" value={f.phone} onChange={set("phone")} /></Field>
        <Field label={t("auth.password")} hint={t("auth.passwordHint")}><BoxedInput icon="lock" type="password" autoComplete="new-password" value={f.password} onChange={set("password")} required /></Field>
      </form>
    </AuthShell>
  )
}
