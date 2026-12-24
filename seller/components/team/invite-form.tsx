"use client"
import * as React from "react"
import { Banner, Button, Field, Input, Tabs, useToast } from "@ciuna/ui-web"
import { api, ApiError } from "@/lib/api"
import { useErrorText, useT } from "@/lib/i18n"
import { ASSIGNABLE_ROLES, rolePermKey, type AssignableRole } from "./roles"

/** An email and a role; the link opens Seller with the role already set. Used in the sheet and on /settings/team/invite. */
export function useInviteForm(onSent: () => void) {
  const { t } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const [email, setEmail] = React.useState("")
  const [role, setRole] = React.useState<AssignableRole>("staff")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  async function invite(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    setBusy(true); setError(null)
    try {
      const { invite, emailed } = await api<{ invite: { token: string }; emailed?: boolean }>("/api/merchant/team/invites", { method: "POST", json: { email, role } })
      const link = `${window.location.origin}/onboarding?invite=${invite.token}`
      try { await navigator.clipboard.writeText(link); toast.show(t(emailed ? "team.invite.sent" : "team.invite.copied")) } catch { toast.show(emailed ? t("team.invite.sent") : link) }
      setEmail(""); setRole("staff"); setBusy(false)
      onSent()
    } catch (err) { setError(errText(err instanceof ApiError ? err.code : undefined)); setBusy(false) }
  }

  const form = (
    <form id="invite-form" onSubmit={invite} noValidate className="space-y-3.5">
      <Field label={t("auth.email")}><Input type="email" autoComplete="off" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Tabs<AssignableRole> value={role} onChange={setRole} items={ASSIGNABLE_ROLES.map((r) => ({ value: r, label: t(`role.${r}`) }))} />
      <p className="text-[13px] font-medium leading-[18px] text-ink-2">{t(rolePermKey(role))}</p>
      <p className="text-[13px] font-medium leading-[18px] text-ink-2">{t("team.invite.expires")}</p>
      {error ? <Banner tone="destructive" title={error} /> : null}
    </form>
  )
  const submit = <Button type="submit" form="invite-form" size="lg" className="flex-1 md:flex-none" busy={busy} disabled={!email.trim()}>{t("team.invite.cta")}</Button>
  return { form, submit }
}
