"use client"

import { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { EmptyState } from "@/components/office/empty-state"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Plus, Trash2, Loader2, Users, Check, Minus } from "lucide-react"
import { officeFetch } from "@/lib/api-client"
import { useAuth } from "@/lib/auth-context"
import { intlLocale, t } from "@/lib/i18n"
import { localCountryName } from "@/lib/country-service"
import { LIVE_REGIONS } from "@ciuna/shared"
import { Switch } from "@/components/ui/switch"
import { AuthenticatorReset } from "@/components/settings/authenticator-reset"
import { SUPER_ADMIN_ROLE } from "@/lib/admin-role"
// The API's own role table, so the matrix cannot drift from what the server enforces. The file has no imports.
import { ADMIN_ROLE_PERMISSIONS, type AdminPermission } from "../../../api/lib/admin-roles"

const ASSIGNABLE_ROLES = ["support", "ops", "finance", "compliance", "admin", "super_admin"]

/** What each role is for, shown where a role is chosen. Keep in step with `api/lib/admin-roles.ts`. */
const ROLE_SUMMARY: Record<string, string> = {
  support: "Answers requests, follows orders and reads users and merchants. No refunds.",
  ops: "Runs merchants, listings, orders, experts, catalog and users. No money movement.",
  finance: "Payouts, refunds, rates and transfers. Reads users and merchants.",
  compliance: "Merchant and identity checks, verification rules and user blocks.",
  admin: "Everything except managing the Office team.",
  super_admin: "Everything, including the Office team and approval settings.",
}

/** Every server permission in words. A new permission in `api/lib/admin-roles.ts` fails the type check until it is named here. */
const PERMISSION_LABELS: Record<AdminPermission, string> = {
  "merchants.read": "View merchants",
  "merchants.review": "Review merchants and moderate reviews",
  "merchants.manage": "Manage merchants",
  "listings.review": "Review listings",
  "orders.manage": "Manage and refund orders",
  "catalog.manage": "Manage the catalog",
  "experts.manage": "Manage experts",
  "users.read": "View users",
  "users.manage": "Manage and block users",
  "support.read": "View support requests",
  "support.manage": "Reply to support requests",
  "transactions.manage": "Manage transfers",
  "rates.manage": "Change rates and payment methods",
  "finance.manage": "Payouts and finance",
  "fees.manage": "Change fees",
  "kyb.manage": "Verification requirements",
  "compliance.manage": "Decide compliance alerts and rules",
  "notifications.broadcast": "Send announcements",
  "settings.manage": "Edit settings##permission",
  "audit.read": "View the audit log",
  "roles.manage": "Manage the Office team",
}

const MATRIX_ROLES = ["ops", "support", "finance", "compliance", "admin", "super_admin"] as const

export type AdminUserRow = {
  id: string
  email: string
  name: string | null
  role: string
  status: string | null
  created_at: string | null
  /** Absent until the database records it. */
  last_active_at?: string | null
  /** Countries this person works in; null is all. Absent until office-controls.sql has run. */
  regions?: string[] | null
}

const REGION_NAMES: Record<string, string> = { RU: "Russia" }
const regionName = (code: string) => localCountryName(code, REGION_NAMES[code] ?? code)

function formatAdminRole(role: string): string {
  if (role === SUPER_ADMIN_ROLE) return "Super admin"
  if (role === "admin") return "Admin"
  if (role === "ops") return "Operations"
  return role
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ")
}

function formatAdminStatus(status: string | null): string {
  if (status == null || status === "") return "—"
  const s = status.toLowerCase()
  if (s === "active") return t("Active##staff")
  if (s === "inactive") return t("Inactive##staff")
  return status.charAt(0).toUpperCase() + status.slice(1)
}

function StaffStatus({ status }: { status: string | null }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${status === "active" ? "bg-success-surface text-success-text" : "bg-neutral-surface text-neutral-text"}`}>
      {formatAdminStatus(status)}
    </span>
  )
}

function AdminUsersTableSkeleton() {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>
              <Skeleton className="h-4 w-36" />
            </TableHead>
            <TableHead>
              <Skeleton className="h-4 w-44" />
            </TableHead>
            <TableHead>
              <Skeleton className="h-4 w-20" />
            </TableHead>
            <TableHead>
              <Skeleton className="h-4 w-16" />
            </TableHead>
            <TableHead className="w-[100px]">
              <Skeleton className="h-4 w-8" />
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: 6 }).map((_, i) => (
            <TableRow key={i}>
              <TableCell>
                <Skeleton className="h-4 w-32" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-48" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-5 w-24 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-5 w-16 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-8 w-8 rounded-md" />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export type OfficeAdminUsersPanelProps = {
  settingsBootComplete: boolean
  adminUsers: AdminUserRow[]
  onReloadAdminUsers: () => Promise<void>
}

export function OfficeAdminUsersPanel({
  settingsBootComplete,
  adminUsers,
  onReloadAdminUsers,
}: OfficeAdminUsersPanelProps) {
  const { user } = useAuth()
  const [actionSaving, setActionSaving] = useState(false)
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState("")
  const [name, setName] = useState("")
  const [role, setRole] = useState("ops")
  const [formError, setFormError] = useState("")
  const [panelError, setPanelError] = useState("")
  const [deactivating, setDeactivating] = useState<AdminUserRow | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const openRow = adminUsers.find((u) => u.id === openId) ?? null
  const shown = useLastValue(openRow)

  const showSkeleton = !settingsBootComplete
  const hasActivity = adminUsers.some((u) => u.last_active_at !== undefined)
  const hasRegions = adminUsers.some((u) => u.regions !== undefined)
  const scope = (r: string[] | null | undefined) => (r ? r.map(regionName).join(", ") : t("All countries"))
  const lastActive = (v: string | null | undefined) => (v ? new Date(v).toLocaleString(intlLocale(), { dateStyle: "medium", timeStyle: "short" }) : t("Never##active"))
  const showEmpty = settingsBootComplete && adminUsers.length === 0
  const showTable = settingsBootComplete && adminUsers.length > 0

  const handleCreate = async () => {
    setFormError("")
    setActionSaving(true)
    try {
      const res = await officeFetch("/api/admin/admin-users", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), name: name.trim(), role }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) {
        setFormError(j?.error || t("Could not add the admin. Try again."))
        return
      }
      setOpen(false)
      setEmail("")
      setName("")
      await onReloadAdminUsers()
    } finally {
      setActionSaving(false)
    }
  }

  const handleRole = async (id: string, next: string) => {
    setActionSaving(true)
    try {
      const res = await officeFetch(`/api/admin/admin-users/${id}`, { method: "PATCH", body: JSON.stringify({ role: next }) })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) setPanelError(j?.error || t("Could not change the role. Try again."))
      else setPanelError("")
      await onReloadAdminUsers()
    } finally {
      setActionSaving(false)
    }
  }

  const handleRegions = async (id: string, regions: string[] | null) => {
    setActionSaving(true)
    try {
      const res = await officeFetch(`/api/admin/admin-users/${id}`, { method: "PATCH", body: JSON.stringify({ regions }) })
      const j = await res.json().catch(() => ({}))
      setPanelError(res.ok ? "" : j?.error || t("Could not change the countries. Try again."))
      await onReloadAdminUsers()
    } finally {
      setActionSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    setActionSaving(true)
    try {
      const res = await officeFetch(`/api/admin/admin-users/${id}`, { method: "DELETE" })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) {
        setPanelError(j?.error || t("Could not deactivate the admin. Try again."))
        return
      }
      await onReloadAdminUsers()
    } finally {
      setActionSaving(false)
    }
  }

  return (
    <Tabs defaultValue="staff">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList aria-label={t("Roles view")}>
          <TabsTrigger value="staff">{t("Staff")}</TabsTrigger>
          <TabsTrigger value="permissions">{t("Permissions")}</TabsTrigger>
        </TabsList>
          <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setFormError("") }}>
            <DialogTrigger asChild>
              <Button className="h-10" disabled={!settingsBootComplete}>
                <Plus className="h-4 w-4" aria-hidden />
                {t("Add admin")}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t("Invite admin")}</DialogTitle>
                <DialogDescription>{t("They get an email to set a password and sign in.")}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                {formError ? (
                  <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{formError}</p>
                ) : null}
                <div className="space-y-2">
                  <Label htmlFor="admin-email">{t("Email")}</Label>
                  <Input
                    id="admin-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@example.com"
                    autoComplete="off"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="admin-name">{t("Display name")}</Label>
                  <Input
                    id="admin-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t("Optional")}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="admin-role">{t("Role")}</Label>
                  <select
                    id="admin-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {ASSIGNABLE_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {t(formatAdminRole(r))}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground">{t(ROLE_SUMMARY[role] ?? "")}</p>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" className="h-10" onClick={() => setOpen(false)} disabled={actionSaving}>
                    {t("Cancel")}
                  </Button>
                  <Button className="h-10" disabled={actionSaving || !email.trim()} onClick={() => void handleCreate()}>
                    {actionSaving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                    {t("Send invite")}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
      </div>
      <TabsContent value="staff">
        <Card className="gap-0 overflow-hidden py-0">
          <CardContent className="px-0">
        {panelError ? (
          <p role="alert" className="m-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{panelError}</p>
        ) : null}
        {showSkeleton ? <AdminUsersTableSkeleton /> : null}

        {showTable ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("Staff")}</TableHead>
                  <TableHead>{t("Role")}</TableHead>
                  <TableHead>{t("Email")}</TableHead>
                  {hasRegions ? <TableHead>{t("Countries")}</TableHead> : null}
                  {hasActivity ? <TableHead>{t("Last active")}</TableHead> : null}
                  <TableHead>{t("Status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {adminUsers.map((r) => (
                  <RecordRow key={r.id} data-state={openId === r.id ? "selected" : undefined} onOpen={() => { setPanelError(""); setOpenId(r.id) }}>
                    <TableCell className="font-medium">{r.name?.trim() || "—"}</TableCell>
                    <TableCell>{t(formatAdminRole(r.role))}</TableCell>
                    <TableCell className="text-muted-foreground">{r.email}</TableCell>
                    {hasRegions ? <TableCell>{scope(r.regions)}</TableCell> : null}
                    {hasActivity ? <TableCell className="whitespace-nowrap text-muted-foreground">{lastActive(r.last_active_at)}</TableCell> : null}
                    <TableCell><StaffStatus status={r.status} /></TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : null}

        {showEmpty ? (
          <EmptyState icon={Users} title={t("No admin users yet")} hint={t("Invite someone to give them Office access.")} />
        ) : null}
          </CardContent>
        </Card>
      </TabsContent>
      <TabsContent value="permissions">
        <Card className="gap-0 overflow-hidden py-0">
          <CardContent className="px-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("Permission")}</TableHead>
                  {MATRIX_ROLES.map((x) => <TableHead key={x}>{t(formatAdminRole(x))}</TableHead>)}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(Object.keys(PERMISSION_LABELS) as AdminPermission[]).map((p) => (
                  <TableRow key={p}>
                    <TableCell className="min-w-[180px] font-medium">{t(PERMISSION_LABELS[p])}</TableCell>
                    {MATRIX_ROLES.map((x) => (
                      <TableCell key={x}>
                        {ADMIN_ROLE_PERMISSIONS[x].has(p)
                          ? <Check className="size-4 text-success-text" role="img" aria-label={t("Allowed")} aria-hidden={false} />
                          : <Minus className="size-4 text-muted-foreground" role="img" aria-label={t("Not allowed")} aria-hidden={false} />}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </TabsContent>
      <Sheet
        open={!!openRow}
        onOpenChange={(o) => { if (!o) setOpenId(null) }}
        title={
          <span className="flex flex-wrap items-center gap-2">
            {shown?.name?.trim() || shown?.email || t("Administrator")}
            {shown ? <StaffStatus status={shown.status} /> : null}
          </span>
        }
        description={shown ? (shown.created_at ? t("{email} · added {date}", { email: shown.email, date: new Date(shown.created_at).toLocaleDateString(intlLocale()) }) : shown.email) : undefined}
        bodyClassName="space-y-4"
        footer={shown?.status === "active" ? (
          <Button
            variant="destructive"
            className="h-10"
            disabled={actionSaving || shown.id === user?.id}
            onClick={() => setDeactivating(shown)}
            title={shown.id === user?.id ? t("Cannot deactivate yourself") : undefined}
          >
            <Trash2 className="mr-1.5 h-4 w-4" aria-hidden />{t("Deactivate")}
          </Button>
        ) : undefined}
      >
        {panelError ? (
          <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{panelError}</p>
        ) : null}
        {shown ? (
          <dl className="grid grid-cols-[auto_1fr] items-start gap-x-4 border-b py-3 text-sm">
            <dt className="py-2 font-semibold">{t("Role")}</dt>
            <dd className="flex justify-end text-right">
              {shown.status === "active" && shown.id !== user?.id ? (
                <div className="flex max-w-xs flex-col items-end gap-1.5">
                  <select
                    aria-label={t("Role for {email}", { email: shown.email })}
                    value={ASSIGNABLE_ROLES.includes(shown.role) ? shown.role : "ops"}
                    disabled={actionSaving}
                    onChange={(e) => void handleRole(shown.id, e.target.value)}
                    className="h-10 rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {ASSIGNABLE_ROLES.map((x) => (
                      <option key={x} value={x}>
                        {t(formatAdminRole(x))}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground">{t(ROLE_SUMMARY[ASSIGNABLE_ROLES.includes(shown.role) ? shown.role : "ops"])}</p>
                </div>
              ) : (
                <span className="py-2">{t(formatAdminRole(shown.role))}</span>
              )}
            </dd>
          </dl>
        ) : null}
        {shown && hasActivity ? (
          <p className="flex justify-between gap-4 text-sm"><span className="font-semibold">{t("Last active")}</span><span className="text-muted-foreground">{lastActive(shown.last_active_at)}</span></p>
        ) : null}
        {shown && hasRegions ? (
          <section className="space-y-1 border-t pt-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("Countries")}</h3>
            <div className="flex items-center justify-between gap-3 py-2">
              <Label htmlFor="staff-all-regions" className="text-sm font-semibold">{t("All countries")}</Label>
              <Switch id="staff-all-regions" checked={!shown.regions} disabled={actionSaving || shown.id === user?.id} onCheckedChange={(v) => void handleRegions(shown.id, v ? null : [...LIVE_REGIONS])} />
            </div>
            {shown.regions ? LIVE_REGIONS.map((code) => {
              const on = shown.regions!.includes(code)
              return (
                <div key={code} className="flex items-center justify-between gap-3 py-2">
                  <Label htmlFor={`staff-region-${code}`} className="flex items-center gap-2 text-sm"><img src={`/flags/${code.toLowerCase()}.svg`} alt="" className="size-4 rounded-full object-cover" />{regionName(code)}</Label>
                  {/* The last country cannot be switched off: deactivate the person instead. */}
                  <Switch id={`staff-region-${code}`} checked={on} disabled={actionSaving || shown.id === user?.id || (on && shown.regions!.length === 1)} onCheckedChange={(v) => void handleRegions(shown.id, LIVE_REGIONS.filter((r) => (r === code ? v : shown.regions!.includes(r))))} />
                </div>
              )
            }) : null}
            <p className="text-xs text-muted-foreground">{t("New countries open only to people with all countries, or with that country switched on.")}</p>
          </section>
        ) : null}
        {shown && shown.id !== user?.id ? <AuthenticatorReset key={shown.id} userId={shown.id} name={shown.name?.trim() || shown.email} /> : null}
      </Sheet>
      <AlertDialog open={!!deactivating} onOpenChange={(o) => { if (!o) setDeactivating(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Deactivate this admin?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {deactivating ? t("{email} will no longer be able to sign in to Office.", { email: deactivating.email }) : t("will no longer be able to sign in to Office.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                const id = deactivating?.id
                setDeactivating(null)
                if (id) void handleDelete(id)
              }}
            >
              {t("Deactivate")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Tabs>
  )
}
