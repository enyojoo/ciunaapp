"use client"
import * as React from "react"
import { Plus, UserRound } from "@ciuna/ui-web"
import { Button, ConfirmDialog, SidePanel, Skeleton, StatusBadge, cn, useToast } from "@ciuna/ui-web"
import { SellerNoAccess } from "@/components/no-access"
import { api, ApiError } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { Avatar, BackLink, Group, ListRow, PayRow } from "@/components/money/ui"
import { ASSIGNABLE_ROLES, rolePermKey } from "@/components/team/roles"
import { SectionHeader } from "@/components/settings/section-header"
import { useInviteForm } from "@/components/team/invite-form"
import { useRecordSheet } from "@/hooks/use-record-sheet"
import { useMedia } from "@/hooks/use-media"
import { RecordLink, TableRow, TableShell, td, th } from "@/components/record-table"

interface Member { user_id: string; role: string; users: { email: string; first_name: string | null; last_name: string | null } | null }
interface Team { members: Member[]; invites: Array<{ id: string; email: string; role: string; expires_at: string }> }

/** Team: the owner, managers and staff, then pending invites. A person opens in the right-hand sheet, where each role says in plain words what it can do. */
export function TeamSection() {
  const { merchant, can, me } = useSeller()
  const { t, locale } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const team = useQuery<Team>(can("team") ? "team" : null, () => api("/api/merchant/team"))
  // Rows under 768, a table from 768.
  const wide = useMedia("(min-width: 768px)")
  const sheet = useRecordSheet()
  const [pick, setPick] = React.useState("staff")
  const [saving, setSaving] = React.useState(false)
  const [removing, setRemoving] = React.useState<string | null>(null)
  const invite = useInviteForm(() => { sheet.close(); void team.reload() })
  const members = team.data?.members ?? []
  const invites = team.data?.invites ?? []
  const member = members.find((m) => m.user_id === sheet.id) ?? null
  const pending = invites.find((i) => i.id === sheet.id) ?? null
  React.useEffect(() => { if (member) setPick(member.role) }, [member?.user_id, member?.role]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!merchant) return null
  if (!can("team")) return <SellerNoAccess />

  const nameOf = (m: Member) => [m.users?.first_name, m.users?.last_name].filter(Boolean).join(" ") || m.users?.email || ""
  const youMark = (m: Member) => (m.user_id === me?.user.id ? ` · ${t("team.you")}` : "")
  const editable = Boolean(member && member.role !== "owner" && member.user_id !== me?.user.id)
  const inviting = sheet.id === "invite"
  const day = (iso: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso))

  async function saveRole() {
    if (!member) return
    setSaving(true)
    try { await api(`/api/merchant/team/members/${member.user_id}`, { method: "PATCH", json: { role: pick } }); await team.reload(); sheet.close() } catch (err) { toast.show(errText(err instanceof ApiError ? err.code : undefined), "error") } finally { setSaving(false) }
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
        action={<Button size="sm" onClick={() => sheet.open("invite")}><Plus aria-hidden />{t("team.inviteShort")}</Button>}
      />
      {team.loading && !team.data ? <Skeleton className="h-40 rounded-[20px]" /> : null}
      {!team.data ? null : !wide ? (
        <Group>
          {members.map((m) => <ListRow key={m.user_id} lead={<Avatar name={nameOf(m)} size={44} />} title={`${nameOf(m)}${youMark(m)}`} meta={t(`role.${m.role}`)} chevron onClick={() => sheet.open(m.user_id)} />)}
          {invites.map((i) => <ListRow key={i.id} lead={<Avatar name={i.email} size={44} />} title={i.email} meta={t("team.invitedRole", { role: t(`role.${i.role}`) })} badge={<StatusBadge status="pending" label={t("team.pendingBadge")} />} onClick={() => sheet.open(i.id)} />)}
        </Group>
      ) : (
        <TableShell label={t("team.title")}>
          <thead>
            <tr>
              <th scope="col" className={th}>{t("team.col.person")}</th>
              <th scope="col" className={th}>{t("auth.email")}</th>
              <th scope="col" className={th}>{t("team.role")}</th>
              <th scope="col" className={th}>{t("team.col.status")}</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <TableRow key={m.user_id} onOpen={() => sheet.open(m.user_id)}>
                <td className={cn(td, "whitespace-nowrap")}><span className="flex items-center gap-3"><Avatar name={nameOf(m)} size={32} /><RecordLink href={`/settings?tab=team&open=${m.user_id}`} onOpen={() => sheet.open(m.user_id)}>{`${nameOf(m)}${youMark(m)}`}</RecordLink></span></td>
                <td className={cn(td, "w-full max-w-0 text-ink-2")}><p className="min-w-0 break-words">{m.users?.email}</p></td>
                <td className={cn(td, "whitespace-nowrap")}>{t(`role.${m.role}`)}</td>
                <td className={cn(td, "whitespace-nowrap")}><StatusBadge status="live" label={t("team.activeBadge")} /></td>
              </TableRow>
            ))}
            {invites.map((i) => (
              <TableRow key={i.id} onOpen={() => sheet.open(i.id)}>
                <td className={cn(td, "whitespace-nowrap")}><span className="flex items-center gap-3"><Avatar name={i.email} size={32} /><RecordLink href={`/settings?tab=team&open=${i.id}`} onOpen={() => sheet.open(i.id)}>{t("team.invited")}</RecordLink></span></td>
                <td className={cn(td, "w-full max-w-0 text-ink-2")}><p className="min-w-0 break-words">{i.email}</p></td>
                <td className={cn(td, "whitespace-nowrap")}>{t(`role.${i.role}`)}</td>
                <td className={cn(td, "whitespace-nowrap")}><StatusBadge status="pending" label={t("team.pendingBadge")} /></td>
              </TableRow>
            ))}
          </tbody>
        </TableShell>
      )}

      <SidePanel
        open={Boolean(member) || Boolean(pending) || inviting}
        onOpenChange={(o) => { if (!o) sheet.close() }}
        title={inviting ? t("team.inviteShort") : member ? `${nameOf(member)}${youMark(member)}` : pending?.email ?? t("team.title")}
        description={member?.users?.email ?? undefined}
        footer={inviting ? invite.submit : editable ? <Button size="lg" className="w-full" busy={saving} disabled={pick === member!.role} onClick={saveRole}>{t("team.role.save")}</Button> : undefined}
      >
        {inviting ? invite.form : pending ? (
          <Group className="rounded-[20px] border border-hairline">
            <ListRow title={t("team.role")} value={t(`role.${pending.role}`)} />
            <ListRow title={t("team.col.status")} badge={<StatusBadge status="pending" label={t("team.pendingBadge")} />} />
            <ListRow title={t("team.expiresOn")} value={day(pending.expires_at)} />
          </Group>
        ) : member && !editable ? (
          <Group className="rounded-[20px] border border-hairline">
            <ListRow title={t("team.role")} value={t(`role.${member.role}`)} />
          </Group>
        ) : member ? (
          <div className="space-y-2.5">
            <div role="radiogroup" aria-label={t("team.role")} className="space-y-2.5">
              {ASSIGNABLE_ROLES.map((r) => <PayRow key={r} icon={<UserRound />} title={t(`role.${r}`)} meta={t(rolePermKey(r))} selected={pick === r} onClick={() => setPick(r)} />)}
            </div>
            <Button variant="danger-quiet" className="w-full" onClick={() => { const id = member.user_id; sheet.close(); setRemoving(id) }}>{t("team.remove")}</Button>
          </div>
        ) : null}
      </SidePanel>
      <ConfirmDialog open={Boolean(removing)} onOpenChange={(o) => !o && setRemoving(null)} title={t("team.remove.q")} confirmLabel={t("team.remove")} cancelLabel={t("action.cancel")} destructive onConfirm={remove} />
    </>
  )
}
