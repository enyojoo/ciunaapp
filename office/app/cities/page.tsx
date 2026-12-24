"use client"

import { t, tn } from "@/lib/i18n"
import { useCallback, useEffect, useState } from "react"
import { MapPin, Plus } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Skeleton } from "@/components/ui/skeleton"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { RecordRow } from "@/components/office/record-row"
import { ErrorBanner, NoticeBanner, Pill } from "@/components/finance/finance-ui"
import { fapi, jsonBody } from "@/components/finance/finance-lib"
import { usePermissions } from "@/lib/permissions"

interface City { id: string | null; nameEn: string; nameRu: string; active: boolean; popular: boolean; sort: number }
type Draft = { id: string | null; nameEn: string; nameRu: string; popular: boolean; sort: string; active: boolean }

const PAUSE_NOTE = "Pausing a city removes delivery there at checkout."

export default function CitiesPage() {
  const { ready, can } = usePermissions()
  const [cities, setCities] = useState<City[]>([])
  const [managed, setManaged] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmPause, setConfirmPause] = useState(false)

  const allowed = ready && can("catalog.manage")
  const editable = allowed && managed

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    const res = await fapi<{ cities: City[]; managed: boolean }>("/api/admin/cities")
    if (res.ok) { setCities(Array.isArray(res.data.cities) ? res.data.cities : []); setManaged(res.data.managed !== false) }
    else setError(res.error)
    setLoading(false)
  }, [])
  useEffect(() => { void load() }, [load])

  const open = (c: City | null) => {
    setFormError(null); setNotice(null)
    setDraft(c ? { id: c.id, nameEn: c.nameEn, nameRu: c.nameRu, popular: c.popular, active: c.active, sort: String(c.sort) } : { id: null, nameEn: "", nameRu: "", popular: false, active: true, sort: "1000" })
  }

  const send = async (path: string, method: "POST" | "PATCH", body: unknown, done: string) => {
    setBusy(true); setFormError(null)
    const res = await fapi(path, jsonBody(method, body))
    setBusy(false); setConfirmPause(false)
    if (!res.ok) { setFormError(res.error); return }
    setDraft(null); setNotice(done); void load()
  }

  const save = () => {
    if (!draft) return
    const body = { nameEn: draft.nameEn.trim(), nameRu: draft.nameRu.trim() || draft.nameEn.trim(), popular: draft.popular, sort: Number(draft.sort) }
    void send(draft.id ? `/api/admin/cities/${draft.id}` : "/api/admin/cities", draft.id ? "PATCH" : "POST", body, draft.id ? t("City saved.") : t("City added."))
  }
  const setActive = (active: boolean) => draft?.id && void send(`/api/admin/cities/${draft.id}`, "PATCH", { active }, active ? t("City resumed. Delivery there is available again.") : t("City paused. Delivery there is off at checkout."))

  const d = useLastValue(draft)
  const q = search.trim().toLowerCase()
  const rows = q ? cities.filter((c) => `${c.nameEn} ${c.nameRu}`.toLowerCase().includes(q)) : cities
  const paused = cities.filter((c) => !c.active).length
  const Row = editable ? RecordRow : (({ onOpen: _, ...p }: React.ComponentProps<typeof RecordRow>) => <TableRow {...p} />)

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader title={t("Cities")} description={`${t("Where customers can get delivery.")} ${t(PAUSE_NOTE)}`}
          actions={editable ? <Button className="h-10 bg-primary text-primary-foreground" onClick={() => open(null)}><Plus className="mr-1.5 size-4" aria-hidden />{t("Add city")}</Button> : null} />

        {!managed && !loading && (
          <p className="rounded-md bg-warning-surface px-3 py-2 text-sm text-warning-text" role="status">
            {t("This is the built-in list and cannot be edited yet: the cities database update (cities-categories.sql) has not been run.")}
          </p>
        )}
        <NoticeBanner message={notice} />
        <ErrorBanner message={error} />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Input className="max-w-xs" placeholder={t("Search cities")} aria-label={t("Search cities")} value={search} onChange={(e) => setSearch(e.target.value)} />
          <span className="text-sm tabular-nums text-muted-foreground">{tn(cities.length, "{n} cities, {paused} paused", "{n} cities, {paused} paused", { paused })}</span>
        </div>

        <Card className="overflow-hidden">
          <div className="max-h-[calc(100vh-20rem)] min-h-40 overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-neutral-surface">
                <TableRow>
                  <TableHead className="min-w-44">{t("City")}</TableHead>
                  <TableHead>{t("Russian name")}</TableHead>
                  <TableHead>{t("Popular")}</TableHead>
                  <TableHead className="text-right">{t("Order##sort")}</TableHead>
                  <TableHead>{t("Delivery")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && cities.length === 0 && Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}><TableCell colSpan={5}><Skeleton className="h-8 w-full" /></TableCell></TableRow>
                ))}
                {rows.map((c) => (
                  <Row key={c.id ?? c.nameEn} onOpen={() => open(c)}>
                    <TableCell className="font-medium">{c.nameEn}</TableCell>
                    <TableCell>{c.nameRu}</TableCell>
                    <TableCell className="text-muted-foreground">{c.popular ? t("Yes") : "-"}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{c.sort}</TableCell>
                    <TableCell>{c.active ? <Pill className="bg-success-surface text-success-text">{t("Available##city")}</Pill> : <Pill className="bg-warning-surface text-warning-text">{t("Paused##city")}</Pill>}</TableCell>
                  </Row>
                ))}
              </TableBody>
            </Table>
            {!loading && rows.length === 0 && !error && <EmptyState icon={MapPin} title={q ? t("No cities match") : t("No cities yet")} />}
          </div>
        </Card>
      </div>

      <Sheet
        open={Boolean(draft)}
        onOpenChange={(o) => { if (!o) setDraft(null) }}
        title={d?.id ? d.nameEn : t("Add city")}
        description={d?.id ? (d.active ? t("Delivery available") : t("Paused: no delivery at checkout")) : undefined}
        footer={d ? (
          <>
            {d.id && (d.active
              ? <Button variant="outline" className="mr-auto h-10 text-destructive-text hover:text-destructive-text" disabled={busy} onClick={() => setConfirmPause(true)}>{t("Pause delivery")}</Button>
              : <Button variant="outline" className="mr-auto h-10" disabled={busy} onClick={() => setActive(true)}>{t("Resume delivery")}</Button>)}
            <Button variant="outline" className="h-10" disabled={busy} onClick={() => setDraft(null)}>{t("Cancel")}</Button>
            <Button className="h-10 bg-primary text-primary-foreground" disabled={busy || d.nameEn.trim().length < 2} onClick={save}>{busy ? t("Saving...") : d.id ? t("Save") : t("Add city")}</Button>
          </>
        ) : null}
      >
        {d && (
          <div className="space-y-4">
            <ErrorBanner message={formError} />
            <div className="space-y-1.5">
              <Label htmlFor="city-en">{t("English name")}</Label>
              <Input id="city-en" maxLength={60} value={d.nameEn} onChange={(e) => setDraft({ ...d, nameEn: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="city-ru">{t("Russian name")}</Label>
              <Input id="city-ru" maxLength={60} value={d.nameRu} placeholder={t("Same as English if left empty")} onChange={(e) => setDraft({ ...d, nameRu: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="city-sort">{t("Order in the list")}</Label>
              <Input id="city-sort" type="number" min={0} max={99999} value={d.sort} onChange={(e) => setDraft({ ...d, sort: e.target.value })} />
            </div>
            <label className="flex items-center justify-between gap-3 text-sm">
              {t("Show among popular cities")}
              <Switch checked={d.popular} onCheckedChange={(popular) => setDraft({ ...d, popular })} />
            </label>
            <p className="text-sm text-muted-foreground">{t(PAUSE_NOTE)}</p>
          </div>
        )}
      </Sheet>

      <Dialog open={confirmPause} onOpenChange={setConfirmPause}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("Pause delivery in {city}?", { city: d?.nameEn ?? "" })}</DialogTitle>
            <DialogDescription>{t("Customers will not be able to choose delivery there at checkout until you resume it.")}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="h-10" onClick={() => setConfirmPause(false)}>{t("Keep available")}</Button>
            <Button className="h-10 bg-primary text-primary-foreground" onClick={() => setActive(false)}>{t("Pause delivery")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </OfficeDashboardLayout>
  )
}
