"use client"
import * as React from "react"
import Link from "next/link"
import { Button, Field, Input, Banner } from "@ciuna/ui-web"
import { AuthShell } from "@/components/auth-shell"
import { supabase } from "@/lib/supabase"
import { useT } from "@/lib/i18n"

export default function ForgotPage() {
  const { t } = useT()
  const [email, setEmail] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [sent, setSent] = React.useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    // Same answer whether or not the account exists, so the form cannot be used to find accounts.
    await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/login` }).catch(() => null)
    setBusy(false)
    setSent(true)
  }

  return (
    <AuthShell title={t("auth.forgot.title")} subtitle={t("auth.forgot.subtitle")} footer={<Link href="/login" className="font-semibold text-primary-text">{t("auth.forgot.back")}</Link>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {sent ? <Banner tone="success" title={t("auth.forgot.sent")} /> : null}
        <Field label={t("auth.email")}><Input type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => { setEmail(e.target.value); setSent(false) }} required /></Field>
        <Button type="submit" size="lg" className="w-full" busy={busy} disabled={!email}>{t("auth.forgot.cta")}</Button>
      </form>
    </AuthShell>
  )
}
