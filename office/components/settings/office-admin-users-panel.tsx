"use client"

import { useState } from "react"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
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
import { Badge } from "@/components/ui/badge"
import { EmptyState } from "@/components/office/empty-state"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Plus, Trash2, Loader2, Users } from "lucide-react"
import { officeFetch } from "@/lib/api-client"
import { useAuth } from "@/lib/auth-context"
import { SUPER_ADMIN_ROLE } from "@/lib/admin-role"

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

export type AdminUserRow = {
  id: string
  email: string
  name: string | null
  role: string
  status: string | null
  created_at: string | null
}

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
  if (s === "active") return "Active"
  if (s === "inactive") return "Inactive"
  return status.charAt(0).toUpperCase() + status.slice(1)
}

function AdminUsersTableSkeleton() {
  return (
    <div className="overflow-x-auto rounded-md border">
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
        setFormError(j?.error || "Could not add the admin. Try again.")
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
      if (!res.ok) setPanelError(j?.error || "Could not change the role. Try again.")
      else setPanelError("")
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
        setPanelError(j?.error || "Could not deactivate the admin. Try again.")
        return
      }
      await onReloadAdminUsers()
    } finally {
      setActionSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Office administrators</CardTitle>
        <CardDescription>People who can sign in to Office. The role decides what each can see and do.</CardDescription>
        <CardAction>
          <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setFormError("") }}>
            <DialogTrigger asChild>
              <Button className="h-10" disabled={!settingsBootComplete}>
                <Plus className="h-4 w-4" aria-hidden />
                Add admin
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Invite admin</DialogTitle>
                <DialogDescription>They get an email to set a password and sign in.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                {formError ? (
                  <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{formError}</p>
                ) : null}
                <div className="space-y-2">
                  <Label htmlFor="admin-email">Email</Label>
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
                  <Label htmlFor="admin-name">Display name</Label>
                  <Input
                    id="admin-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="admin-role">Role</Label>
                  <select
                    id="admin-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {ASSIGNABLE_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {formatAdminRole(r)}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground">{ROLE_SUMMARY[role]}</p>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" className="h-10" onClick={() => setOpen(false)} disabled={actionSaving}>
                    Cancel
                  </Button>
                  <Button className="h-10" disabled={actionSaving || !email.trim()} onClick={() => void handleCreate()}>
                    {actionSaving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                    Send invite
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </CardAction>
      </CardHeader>
      <CardContent>
        {panelError ? (
          <p role="alert" className="mb-4 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{panelError}</p>
        ) : null}
        {showSkeleton ? <AdminUsersTableSkeleton /> : null}

        {showTable ? (
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {adminUsers.map((r) => {
                  const displayName = r.name?.trim() || "—"
                  return (
                  <RecordRow key={r.id} onOpen={() => { setPanelError(""); setOpenId(r.id) }}>
                    <TableCell className="font-medium">{displayName}</TableCell>
                    <TableCell className="text-muted-foreground">{r.email}</TableCell>
                    <TableCell>
                      <Badge variant={r.role === SUPER_ADMIN_ROLE ? "default" : "secondary"}>{formatAdminRole(r.role)}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          r.status === "active"
                            ? "bg-success-surface text-success-text"
                            : "bg-neutral-surface text-neutral-text"
                        }
                      >
                        {formatAdminStatus(r.status)}
                      </Badge>
                    </TableCell>
                  </RecordRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        ) : null}

        {showEmpty ? (
          <EmptyState icon={Users} title="No admin users yet" hint="Invite someone to give them Office access." />
        ) : null}
      </CardContent>
      <Sheet
        open={!!openRow}
        onOpenChange={(o) => { if (!o) setOpenId(null) }}
        title={shown?.name?.trim() || shown?.email || "Administrator"}
        description={shown?.email}
        bodyClassName="space-y-4"
        footer={shown?.status === "active" ? (
          <Button
            variant="destructive"
            className="h-10"
            disabled={actionSaving || shown.id === user?.id}
            onClick={() => setDeactivating(shown)}
            title={shown.id === user?.id ? "Cannot deactivate yourself" : undefined}
          >
            <Trash2 className="mr-1.5 h-4 w-4" aria-hidden />Deactivate
          </Button>
        ) : undefined}
      >
        {panelError ? (
          <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{panelError}</p>
        ) : null}
        {shown ? (
          <dl className="grid grid-cols-[8rem_1fr] items-center gap-x-4 gap-y-3 text-sm">
            <dt className="text-muted-foreground">Status</dt>
            <dd>{formatAdminStatus(shown.status)}</dd>
            <dt className="text-muted-foreground">Role</dt>
            <dd>
              {shown.status === "active" && shown.id !== user?.id ? (
                <div className="flex max-w-xs flex-col gap-1.5">
                  <select
                    aria-label={`Role for ${shown.email}`}
                    value={ASSIGNABLE_ROLES.includes(shown.role) ? shown.role : "ops"}
                    disabled={actionSaving}
                    onChange={(e) => void handleRole(shown.id, e.target.value)}
                    className="h-10 rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {ASSIGNABLE_ROLES.map((x) => (
                      <option key={x} value={x}>
                        {formatAdminRole(x)}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground">{ROLE_SUMMARY[ASSIGNABLE_ROLES.includes(shown.role) ? shown.role : "ops"]}</p>
                </div>
              ) : (
                formatAdminRole(shown.role)
              )}
            </dd>
          </dl>
        ) : null}
      </Sheet>
      <AlertDialog open={!!deactivating} onOpenChange={(o) => { if (!o) setDeactivating(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate this admin?</AlertDialogTitle>
            <AlertDialogDescription>
              {deactivating ? `${deactivating.email} ` : ""}will no longer be able to sign in to Office.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                const id = deactivating?.id
                setDeactivating(null)
                if (id) void handleDelete(id)
              }}
            >
              Deactivate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
