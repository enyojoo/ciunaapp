"use client"
import * as React from "react"
import { useRouter } from "next/navigation"
import { Banner, Button, Field, Input, PageHeader, Tabs, useToast } from "@ciuna/ui-web"
import { SellerNoAccess } from "@/components/no-access"
import { api, ApiError } from "@/lib/api"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { BackLink, StickyBar } from "@/components/money/ui"
import { ASSIGNABLE_ROLES, rolePermKey, type AssignableRole } from "@/components/team/roles"

/** Invite: an email and a role; the link opens Seller with the role already set. */
export default function InvitePage() {
  const { merchant, can } = useSeller()
  const { t } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const router = useRouter()
  const [email, setEmail] = React.useState("")
  const [role, setRole] = React.useState<AssignableRole>("staff")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  if (!merchant) return null
  if (!can("team")) return <SellerNoAccess />

  async function invite(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    setBusy(true); setError(null)
    try {
      const { invite } = await api<{ invite: { token: string } }>("/api/merchant/team/invites", { method: "POST", json: { email, role } })
      const link = `${window.location.origin}/onboarding?invite=${invite.token}`
      try { await navigator.clipboard.writeText(link); toast.show(t("team.invite.copied")) } catch { toast.show(link) }
      router.push("/settings?tab=team")
    } catch (err) { setError(errText(err instanceof ApiError ? err.code : undefined)); setBusy(false) }
  }

  return (
    <>
      <PageHeader back={<BackLink href="/settings?tab=team" label={t("action.back")} />} title={t("team.inviteShort")} />
      <form id="invite-form" onSubmit={invite} noValidate className="space-y-3.5 pb-20 md:pb-0">
        <Field label={t("auth.email")}><Input type="email" autoComplete="off" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Tabs<AssignableRole> value={role} onChange={setRole} items={ASSIGNABLE_ROLES.map((r) => ({ value: r, label: t(`role.${r}`) }))} />
        <p className="text-[13px] font-medium leading-[18px] text-ink-2">{t(rolePermKey(role))}</p>
        <p className="text-[13px] font-medium leading-[18px] text-ink-2">{t("team.invite.expires")}</p>
        {error ? <Banner tone="destructive" title={error} /> : null}
      </form>
      <StickyBar>
        <Button type="submit" form="invite-form" size="lg" className="flex-1 md:flex-none" busy={busy} disabled={!email.trim()}>{t("team.invite.cta")}</Button>
      </StickyBar>
    </>
  )
}
