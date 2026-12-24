"use client"

import { t } from "@/lib/i18n"
import { useCallback, useEffect, useState } from "react"
import { Plus, Tags } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { RecordRow } from "@/components/office/record-row"
import { ErrorBanner, NoticeBanner, Pill } from "@/components/finance/finance-ui"
import { fapi, jsonBody } from "@/components/finance/finance-lib"
import { usePermissions } from "@/lib/permissions"

const SCOPES = [
  { value: "food_main", label: "Food categories" },
  { value: "mart_main", label: "Mart categories" },
  { value: "expert_main", label: "Expert categories" },
  { value: "food_menu", label: "Food menu sections" },
  { value: "mart_menu", label: "Mart menu sections" },
]
const LANGUAGES = [["en", "English"], ["ru", "Russian"], ["fr", "French"], ["es", "Spanish"], ["zh", "Chinese"], ["pt", "Portuguese"]] as const

interface Category { id: string; names: Record<string, string>; active: boolean; sort: number; builtIn: boolean }
type Draft = { isNew: boolean; id: string; names: Record<string, string>; active: boolean; sort: string }

export default function CategoriesPage() {
  const { ready, can } = usePermissions()
  const [scope, setScope] = useState("food_main")
  const [lists, setLists] = useState<Record<string, Category[]>>({})
  const [managed, setManaged] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmRetire, setConfirmRetire] = useState(false)

  const editable = ready && can("catalog.manage") && managed

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    const res = await fapi<{ managed: boolean; categories: Record<string, Category[]> }>("/api/admin/categories")
    if (res.ok) { setLists(res.data.categories || {}); setManaged(res.data.managed !== false) }
    else setError(res.error)
    setLoading(false)
  }, [])
  useEffect(() => { void load() }, [load])

  const found = lists[scope]
  const rows = Array.isArray(found) ? found : []
  const scopeLabel = SCOPES.find((s) => s.value === scope)!.label

  const open = (c: Category | null) => {
    setFormError(null); setNotice(null)
    setDraft(c ? { isNew: false, id: c.id, names: { ...c.names }, active: c.active, sort: String(c.sort) } : { isNew: true, id: "", names: {}, active: true, sort: "1000" })
  }

  const send = async (method: "POST" | "PATCH", body: Record<string, unknown>, done: string) => {
    setBusy(true); setFormError(null)
    const res = await fapi("/api/admin/categories", jsonBody(method, { scope, ...body }))
    setBusy(false); setConfirmRetire(false)
    if (!res.ok) { setFormError(res.error); return }
    setDraft(null); setNotice(done); void load()
  }

  const save = () => {
    if (!draft) return
    const body = { names: draft.names, sort: Number.parseInt(draft.sort, 10) || 0 }
    if (draft.isNew) void send("POST", { ...body, ...(draft.id.trim() ? { id: draft.id.trim() } : {}) }, t("Category added."))
    else void send("PATCH", { ...body, id: draft.id }, t("Category saved."))
  }
  const setActive = (active: boolean) => draft && void send("PATCH", { id: draft.id, active }, active ? t("Category restored.") : t("Category retired."))

  const d = useLastValue(draft)
  const Row = editable ? RecordRow : (({ onOpen: _, ...p }: React.ComponentProps<typeof RecordRow>) => <TableRow {...p} />)

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader title={t("Categories")} description={t("What sellers and experts can file their listings under. Retired categories cannot be newly chosen; existing listings keep them.")}
          actions={editable ? <Button className="h-10 bg-primary text-primary-foreground" onClick={() => open(null)}><Plus className="mr-1.5 size-4" aria-hidden />{t("Add category")}</Button> : null} />

        {!managed && !loading && (
          <p className="rounded-md bg-warning-surface px-3 py-2 text-sm text-warning-text" role="status">
            {t("The built-in lists are in use and cannot be edited yet: the categories database update (cities-categories.sql) has not been run.")}
          </p>
        )}
        <NoticeBanner message={notice} />
        <ErrorBanner message={error} />

        <div className="max-w-full overflow-x-auto">
          <Tabs value={scope} onValueChange={(v) => { setScope(v); setNotice(null) }}>
            <TabsList aria-label={t("Category list")}>
              {SCOPES.map((s) => <TabsTrigger key={s.value} value={s.value}>{t(s.label)}</TabsTrigger>)}
            </TabsList>
          </Tabs>
        </div>

        <Card className="overflow-hidden">
          <div className="max-h-[calc(100vh-20rem)] min-h-40 overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-neutral-surface">
                <TableRow>
                  <TableHead className="min-w-44">{t("English name")}</TableHead>
                  <TableHead>{t("Russian name")}</TableHead>
                  <TableHead>{t("ID")}</TableHead>
                  <TableHead className="text-right">{t("Order##sort")}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && rows.length === 0 && Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}><TableCell colSpan={5}><Skeleton className="h-8 w-full" /></TableCell></TableRow>
                ))}
                {rows.map((c) => (
                  <Row key={c.id} onOpen={() => open(c)}>
                    <TableCell className="font-medium">{c.names?.en || c.id}</TableCell>
                    <TableCell>{c.names?.ru || "-"}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{c.id}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{c.sort}</TableCell>
                    <TableCell>{c.active ? <Pill className="bg-success-surface text-success-text">{t("In use")}</Pill> : <Pill className="bg-neutral-surface text-neutral-text">{t("Retired")}</Pill>}</TableCell>
                  </Row>
                ))}
              </TableBody>
            </Table>
            {!loading && rows.length === 0 && !error && <EmptyState icon={Tags} title={t("No categories in this list")} />}
          </div>
        </Card>
      </div>

      <Sheet
        open={Boolean(draft)}
        onOpenChange={(o) => { if (!o) setDraft(null) }}
        title={d?.isNew ? t("Add category") : d?.names.en || d?.id || ""}
        description={t(scopeLabel)}
        footer={d ? (
          <>
            {!d.isNew && (d.active
              ? <Button variant="outline" className="mr-auto h-10 text-destructive-text hover:text-destructive-text" disabled={busy} onClick={() => setConfirmRetire(true)}>{t("Retire")}</Button>
              : <Button variant="outline" className="mr-auto h-10" disabled={busy} onClick={() => setActive(true)}>{t("Restore")}</Button>)}
            <Button variant="outline" className="h-10" disabled={busy} onClick={() => setDraft(null)}>{t("Cancel")}</Button>
            <Button className="h-10 bg-primary text-primary-foreground" disabled={busy || !d.names.en?.trim()} onClick={save}>{busy ? t("Saving...") : d.isNew ? t("Add category") : t("Save")}</Button>
          </>
        ) : null}
      >
        {d && (
          <div className="space-y-4">
            <ErrorBanner message={formError} />
            {LANGUAGES.map(([code, label]) => (
              <div key={code} className="space-y-1.5">
                <Label htmlFor={`cat-${code}`}>{code === "en" ? t(label) : t("{label} (optional)", { label: t(label) })}</Label>
                <Input id={`cat-${code}`} maxLength={60} value={d.names[code] || ""} onChange={(e) => setDraft({ ...d, names: { ...d.names, [code]: e.target.value } })} />
              </div>
            ))}
            <div className="space-y-1.5">
              <Label htmlFor="cat-id">{t("ID")}</Label>
              <Input id="cat-id" maxLength={40} value={d.id} disabled={!d.isNew} placeholder={t("Made from the English name if left empty")} onChange={(e) => setDraft({ ...d, id: e.target.value })} />
              <p className="text-xs text-muted-foreground">{t("IDs never change after a category is added.")}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cat-sort">{t("Order in the list")}</Label>
              <Input id="cat-sort" type="number" min={0} value={d.sort} onChange={(e) => setDraft({ ...d, sort: e.target.value })} />
            </div>
          </div>
        )}
      </Sheet>

      <Dialog open={confirmRetire} onOpenChange={setConfirmRetire}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("Retire {name}?", { name: d?.names.en || d?.id || "" })}</DialogTitle>
            <DialogDescription>{t("It can no longer be chosen for new listings. Existing listings keep it, and you can restore it later.")}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="h-10" onClick={() => setConfirmRetire(false)}>{t("Keep")}</Button>
            <Button className="h-10 bg-primary text-primary-foreground" onClick={() => setActive(false)}>{t("Retire category")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </OfficeDashboardLayout>
  )
}
