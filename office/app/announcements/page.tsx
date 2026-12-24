"use client"

import { t, tn } from "@/lib/i18n"
import { useCallback, useEffect, useRef, useState } from "react"
import { Megaphone, Plus } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Skeleton } from "@/components/ui/skeleton"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { RecordRow } from "@/components/office/record-row"
import { DetailRow, ErrorBanner, NoticeBanner, Pill } from "@/components/finance/finance-ui"
import { fapi, formatDateTime, jsonBody } from "@/components/finance/finance-lib"
import { usePermissions } from "@/lib/permissions"

const LANGUAGES = [["en", "English"], ["ru", "Russian"], ["fr", "French"], ["es", "Spanish"], ["zh", "Chinese"], ["pt", "Portuguese"]] as const
const STATUS: Record<string, { label: string; cls: string }> = {
  queued: { label: "Queued", cls: "bg-warning-surface text-warning-text" },
  sending: { label: "Sending", cls: "bg-warning-surface text-warning-text" },
  sent: { label: "Sent", cls: "bg-success-surface text-success-text" },
  cancelled: { label: "Cancelled", cls: "bg-neutral-surface text-neutral-text" },
}
const NOTICE = "For service notices only, such as outages, delivery changes or policy updates. Not for marketing or promotions. Customers can opt out of announcements, and those who have are not sent them."

interface Broadcast { id: string; title: Record<string, string>; body: Record<string, string>; language: string | null; status: string; recipients: number; processed: number; delivered: number; created_at: string; finished_at: string | null }
type Draft = { title: Record<string, string>; body: Record<string, string>; language: string }
type Preview = { recipients: number; optedOut: number }

const languageName = (code: string | null) => (code ? t(LANGUAGES.find((l) => l[0] === code)?.[1] ?? code) : t("All customers"))
const StatusPill = ({ status }: { status: string }) => <Pill className={STATUS[status]?.cls ?? "bg-neutral-surface text-neutral-text"}>{t(`${STATUS[status]?.label ?? status}##announcement`)}</Pill>

export default function AnnouncementsPage() {
  const { ready, can } = usePermissions()
  const allowed = ready && can("notifications.broadcast")
  const [rows, setRows] = useState<Broadcast[]>([])
  const [available, setAvailable] = useState(true)
  const [limit, setLimit] = useState(3)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [confirm, setConfirm] = useState<"send" | "cancel" | null>(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  // one key per wording and audience, so a retry after a lost reply cannot send twice
  const key = useRef<{ sig: string; value: string } | null>(null)

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    const res = await fapi<{ available: boolean; dailyLimit: number; broadcasts: Broadcast[] }>("/api/admin/broadcasts")
    if (res.ok) {
      setRows(Array.isArray(res.data.broadcasts) ? res.data.broadcasts : [])
      setAvailable(res.data.available !== false)
      if (typeof res.data.dailyLimit === "number") setLimit(res.data.dailyLimit)
    } else setError(res.error)
    setLoading(false)
  }, [])
  useEffect(() => { void load() }, [load])

  // the same count the database uses: cancelled before anyone was reached does not count
  const used = rows.filter((r) => Date.parse(r.created_at) > Date.now() - 86_400_000 && !(r.status === "cancelled" && r.processed === 0)).length
  const atLimit = used >= limit

  const compose = () => { setDraft({ title: {}, body: {}, language: "" }); setPreview(null); setFormError(null); setNotice(null) }
  const edit = (next: Draft) => { setDraft(next); setPreview(null) }
  const audience = (language: string) => (language ? { language } : {})

  const count = async () => {
    if (!draft) return null
    setBusy(true); setFormError(null)
    const res = await fapi<Preview>("/api/admin/broadcasts/preview", jsonBody("POST", { audience: audience(draft.language) }))
    setBusy(false)
    if (!res.ok) { setFormError(res.error); return null }
    setPreview(res.data)
    return res.data
  }
  const review = async () => { if (await count()) setConfirm("send") }

  const send = async () => {
    if (!draft) return
    setConfirm(null); setBusy(true); setFormError(null)
    const sig = JSON.stringify(draft)
    if (key.current?.sig !== sig) key.current = { sig, value: crypto.randomUUID() }
    const res = await fapi("/api/admin/broadcasts", jsonBody("POST", { title: draft.title, body: draft.body, audience: audience(draft.language), idempotencyKey: key.current.value }))
    setBusy(false)
    if (!res.ok) { setFormError(res.code === "IDEMPOTENCY_CONFLICT" ? t("This announcement was already queued with different wording. Close and check the list.") : res.error); return }
    key.current = null
    setDraft(null); setNotice(t("Announcement queued. It goes out in batches over the next few minutes.")); void load()
  }

  const cancel = async () => {
    if (!selected) return
    setConfirm(null); setBusy(true); setFormError(null)
    const res = await fapi(`/api/admin/broadcasts/${selected}/cancel`, { method: "POST" })
    setBusy(false)
    if (!res.ok) { setFormError(res.error); void load(); return }
    setSelected(null); setNotice(t("Announcement cancelled. Customers already notified keep it.")); void load()
  }

  const record = useLastValue(rows.find((r) => r.id === selected) ?? null)
  const d = useLastValue(draft)
  const complete = Boolean(d?.title.en?.trim() && d?.body.en?.trim())
  // a language with only a title or only a message would be sent half in English
  const half = d ? LANGUAGES.filter(([c]) => c !== "en" && Boolean(d.title[c]?.trim()) !== Boolean(d.body[c]?.trim())).map((l) => l[1]) : []

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader title={t("Announcements")} description={t(NOTICE)}
          actions={allowed && available ? <Button className="h-10 bg-primary text-primary-foreground" disabled={loading || atLimit} onClick={compose}><Plus className="mr-1.5 size-4" aria-hidden />{t("New announcement")}</Button> : null} />

        {!available && (
          <p className="rounded-md bg-warning-surface px-3 py-2 text-sm text-warning-text" role="status">
            {t("Announcements are not switched on yet: their database update (broadcasts.sql) has not been run.")}
          </p>
        )}
        <NoticeBanner message={notice} />
        <ErrorBanner message={error} />
        {available && !loading && <p className="text-sm text-muted-foreground">{t("{used} of {limit} used in the last 24 hours, across all staff.", { used, limit })}{atLimit ? ` ${t("Try again later.")}` : ""}</p>}

        <Card className="overflow-hidden">
          <div className="max-h-[calc(100vh-20rem)] min-h-40 overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-neutral-surface">
                <TableRow>
                  <TableHead className="min-w-56">{t("Title")}</TableHead>
                  <TableHead>{t("Audience")}</TableHead>
                  <TableHead className="text-right">{t("Recipients")}</TableHead>
                  <TableHead className="text-right">{t("Delivered")}</TableHead>
                  <TableHead>{t("Created")}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && rows.length === 0 && Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}><TableCell colSpan={6}><Skeleton className="h-8 w-full" /></TableCell></TableRow>
                ))}
                {rows.map((r) => (
                  <RecordRow key={r.id} onOpen={() => { setSelected(r.id); setFormError(null); setNotice(null) }}>
                    <TableCell className="font-medium">{r.title?.en}</TableCell>
                    <TableCell className="text-muted-foreground">{languageName(r.language)}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.recipients}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.delivered}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{formatDateTime(r.created_at)}</TableCell>
                    <TableCell><StatusPill status={r.status} /></TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
            {!loading && rows.length === 0 && !error && <EmptyState icon={Megaphone} title={t("No announcements yet")} />}
          </div>
        </Card>
      </div>

      <Sheet
        open={Boolean(draft)}
        onOpenChange={(o) => { if (!o) setDraft(null) }}
        size="lg"
        title={t("New announcement")}
        description={t("English is required. Customers whose language is left empty get the English text.")}
        footer={d ? (
          <>
            <Button variant="outline" className="h-10" disabled={busy} onClick={() => setDraft(null)}>{t("Cancel")}</Button>
            <Button variant="outline" className="h-10" disabled={busy} onClick={() => void count()}>{t("Count recipients")}</Button>
            <Button className="h-10 bg-primary text-primary-foreground" disabled={busy || !complete} onClick={() => void review()}>{busy ? t("Working...") : t("Review and send")}</Button>
          </>
        ) : null}
      >
        {d && (
          <div className="space-y-5">
            <p className="rounded-md bg-warning-surface px-3 py-2 text-sm text-warning-text">{t(NOTICE)}</p>
            <ErrorBanner message={formError} />
            <div className="space-y-1.5">
              <Label htmlFor="ann-audience">{t("Audience")}</Label>
              <select id="ann-audience" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={d.language} onChange={(e) => edit({ ...d, language: e.target.value })}>
                <option value="">{t("All customers")}</option>
                {LANGUAGES.map(([c, l]) => <option key={c} value={c}>{t("Customers using {language}", { language: t(l) })}</option>)}
              </select>
              {preview && <p className="text-sm text-muted-foreground" role="status">{tn(preview.recipients, "{n} customers would get it. {optedOut} have announcements switched off.", "{n} customers would get it. {optedOut} have announcements switched off.", { optedOut: preview.optedOut })}</p>}
            </div>
            {LANGUAGES.map(([c, l]) => (
              <fieldset key={c} className="space-y-2">
                <legend className="text-sm font-medium">{c === "en" ? t(l) : t("{label} (optional)", { label: t(l) })}</legend>
                <Input aria-label={t("{language} title", { language: t(l) })} placeholder={t("Title")} maxLength={80} value={d.title[c] || ""} onChange={(e) => edit({ ...d, title: { ...d.title, [c]: e.target.value } })} />
                <Textarea aria-label={t("{language} message", { language: t(l) })} placeholder={t("Message")} rows={2} maxLength={240} value={d.body[c] || ""} onChange={(e) => edit({ ...d, body: { ...d.body, [c]: e.target.value } })} />
                <p className="text-right text-xs tabular-nums text-muted-foreground">{(d.body[c] || "").length}/240</p>
              </fieldset>
            ))}
          </div>
        )}
      </Sheet>

      <Sheet
        open={Boolean(selected)}
        onOpenChange={(o) => { if (!o) setSelected(null) }}
        title={record?.title?.en ?? t("Announcement")}
        description={record ? t("Created {date}", { date: formatDateTime(record.created_at) }) : undefined}
        footer={allowed && record && (record.status === "queued" || record.status === "sending")
          ? <Button variant="destructive" className="h-10" disabled={busy} onClick={() => setConfirm("cancel")}>{t("Cancel announcement")}</Button>
          : null}
      >
        {record && (
          <div className="space-y-4">
            <ErrorBanner message={formError} />
            <dl className="divide-y">
              <DetailRow label={t("Status")}><StatusPill status={record.status} /></DetailRow>
              <DetailRow label={t("Audience")}>{languageName(record.language)}</DetailRow>
              <DetailRow label={t("Recipients")}>{String(record.recipients)}</DetailRow>
              <DetailRow label={t("Handled so far")}>{String(record.processed)}</DetailRow>
              <DetailRow label={t("Delivered")}>{String(record.delivered)}</DetailRow>
              {record.finished_at && <DetailRow label={t("Finished")}>{formatDateTime(record.finished_at)}</DetailRow>}
            </dl>
            {LANGUAGES.filter(([c]) => record.title?.[c] || record.body?.[c]).map(([c, l]) => (
              <div key={c} className="rounded-md border px-3 py-2 text-sm">
                <p className="text-xs text-muted-foreground">{t(l)}</p>
                <p className="font-medium">{record.title?.[c]}</p>
                <p className="whitespace-pre-wrap">{record.body?.[c]}</p>
              </div>
            ))}
          </div>
        )}
      </Sheet>

      <Dialog open={confirm === "send"} onOpenChange={(o) => { if (!o) setConfirm(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{tn(preview?.recipients ?? 0, "Send to {n} customers?", "Send to {n} customers?")}</DialogTitle>
            <DialogDescription>
              {d?.language
                ? t("“{title}” goes to customers using {language} with announcements on.", { title: d.title.en?.trim() ?? "", language: languageName(d.language) })
                : t("“{title}” goes to all customers with announcements on.", { title: d?.title.en?.trim() ?? "" })}
              {" "}{t("Confirm that this is a service notice, not marketing. Notifications already delivered cannot be recalled.")}
              {half.length ? ` ${t("Only a title or only a message is filled in for {languages}, so the other part is sent in English.", { languages: half.map((l) => t(l)).join(", ") })}` : ""}
              {preview?.recipients === 0 ? ` ${t("There is nobody to send it to.")}` : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="h-10" onClick={() => setConfirm(null)}>{t("Keep editing")}</Button>
            <Button className="h-10 bg-primary text-primary-foreground" disabled={!preview?.recipients} onClick={() => void send()}>{t("Send announcement")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirm === "cancel"} onOpenChange={(o) => { if (!o) setConfirm(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("Cancel this announcement?")}</DialogTitle>
            <DialogDescription>{t("Sending stops. Customers already notified keep it.")}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="h-10" onClick={() => setConfirm(null)}>{t("Keep sending")}</Button>
            <Button className="h-10 bg-primary text-primary-foreground" onClick={() => void cancel()}>{t("Cancel announcement")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </OfficeDashboardLayout>
  )
}
