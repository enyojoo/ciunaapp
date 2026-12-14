"use client"
import * as React from "react"
import Link from "next/link"
import { Plus, UserRound } from "@ciuna/ui-web"
import { Button, ConfirmDialog,  Sheet, Skeleton, StatusBadge, useToast } from "@ciuna/ui-web"
import { SellerNoAccess } from "@/components/no-access"
import { api, ApiError } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { Avatar, BackLink, Group, ListRow, PayRow } from "@/components/money/ui"
import { ASSIGNABLE_ROLES, rolePermKey } from "@/components/team/roles"
import { SectionHeader } from "@/components/settings/section-header"

interface Member { user_id: string; role: string; users: { email: string; first_name: string | null; last_name: string | null } | null }
interface Team { members: Member[]; invites: Array<{ id: string; email: string; role: string; expires_at: string }> }

/** Team: the owner, managers and staff, then pending invites. A person opens a sheet where each role says in plain words what it can do. */
export function TeamSection() {
  const { merchant, can, me } = useSeller()
  const { t } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const team = useQuery<Team>(can("team") ? "team" : null, () => api("/api/merchant/team"))
  const [editing, setEditing] = React.useState<Member | null>(null)
  const [pick, setPick] = React.useState("staff")
  const [saving, setSaving] = React.useState(false)
  const [removing, setRemoving] = React.useState<string | null>(null)
  if (!merchant) return null
  if (!can("team")) return <SellerNoAccess />

  const nameOf = (m: Member) => [m.users?.first_name, m.users?.last_name].filter(Boolean).join(" ") || m.users?.email || ""

  function open(m: Member) { setEditing(m); setPick(m.role) }
  async function saveRole() {
    if (!editing) return
    setSaving(true)
    try { await api(`/api/merchant/team/members/${editing.user_id}`, { method: "PATCH", json: { role: pick } }); await team.reload(); setEditing(null) } catch (err) { toast.show(errText(err instanceof ApiError ? err.code : undefined), "error") } finally { setSaving(false) }
  }
  async function remove() {
    if (!removing) return
    try { await api(`/api/merchant/team/members/${removing}`, { method: "DELETE" }); await team.reload() } catch (err) { toast.show(errText(err instanceof ApiError ? err.code : undefined), "error") }
    setRemoving(null)
  }

  return (
    <>
      <SectionHeader
        back={<BackLink href="/settings" label={t("action.back")} />}
        title={t("team.title")}
        action={<Button asChild size="sm"><Link href="/settings/team/invite"><Plus aria-hidden />{t("team.inviteShort")}</Link></Button>}
      />
      {team.loading && !team.data ? <Skeleton className="h-40 rounded-[20px]" /> : null}
      {team.data ? (
        <Group>
          {team.data.members.map((m) => {
            const isMe = m.user_id === me?.user.id
            const editable = m.role !== "owner" && !isMe
            return (
              <ListRow
                key={m.user_id}
                lead={<Avatar name={nameOf(m)} size={44} />}
                title={`${nameOf(m)}${isMe ? ` · ${t("team.you")}` : ""}`}
                meta={t(`role.${m.role}`)}
                chevron={editable}
                onClick={editable ? () => open(m) : undefined}
              />
            )
          })}
          {team.data.invites.map((i) => (
            <ListRow key={i.id} lead={<Avatar name={i.email} size={44} />} title={i.email} meta={t("team.invitedRole", { role: t(`role.${i.role}`) })} badge={<StatusBadge status="pending" label={t("team.pendingBadge")} />} />
          ))}
        </Group>
      ) : null}

      <Sheet
        open={Boolean(editing)}
        onOpenChange={(o) => { if (!o) setEditing(null) }}
        title={t("team.roleFor", { name: editing ? nameOf(editing) : "" })}
        footer={<Button size="lg" className="w-full" busy={saving} disabled={!editing || pick === editing.role} onClick={saveRole}>{t("team.role.save")}</Button>}
      >
        <div className="space-y-2.5">
          <div role="radiogroup" aria-label={t("team.role")} className="space-y-2.5">
            {ASSIGNABLE_ROLES.map((r) => <PayRow key={r} icon={<UserRound />} title={t(`role.${r}`)} meta={t(rolePermKey(r))} selected={pick === r} onClick={() => setPick(r)} />)}
          </div>
          <Button variant="danger-quiet" className="w-full" onClick={() => { const id = editing?.user_id ?? null; setEditing(null); setRemoving(id) }}>{t("team.remove")}</Button>
        </div>
      </Sheet>
      <ConfirmDialog open={Boolean(removing)} onOpenChange={(o) => !o && setRemoving(null)} title={t("team.remove.q")} confirmLabel={t("team.remove")} cancelLabel={t("action.cancel")} destructive onConfirm={remove} />
    </>
  )
}
