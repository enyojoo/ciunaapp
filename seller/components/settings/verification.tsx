"use client"
import * as React from "react"
import Link from "next/link"
import { Trash2, Upload } from "@ciuna/ui-web"
import { Banner, Button, Field, Input,  Skeleton, StatusBadge, cn, useToast } from "@ciuna/ui-web"
import { FieldRow, Group, PayTile, Row, StickyBar } from "@/components/flow/parts"
import { RequirePermission } from "@/components/no-access"
import { api, ApiError, uploadFile } from "@/lib/api"
import { useQuery, invalidate } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { ImageUpload } from "@/components/image-upload"
import { SectionHeader } from "@/components/settings/section-header"

interface KybTier { tier: 1 | 2; label: string; requirements: { fields: Array<{ key: string; label: string; required: boolean }>; documents: Array<{ kind: string; label: string; required: boolean; expires: boolean }> } }
interface AppState { status: string; answers: { tier?: number; fields?: Record<string, string> }; checklist: Array<{ key: string; done: boolean; detail?: string; optional?: boolean }>; ready: boolean; rejectionReason: string | null }
interface Doc { id: string; kind: string; file_name: string | null; status: string; reason: string | null; expires_at: string | null }

export function VerificationSection() {
  return <RequirePermission permission="documents"><SetupPageContent /></RequirePermission>
}

function SetupPageContent() {
  const { merchant, refresh } = useSeller()
  const { t } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const app = useQuery<AppState>("application", () => api("/api/merchant/application"))
  const kyb = useQuery<{ tiers: KybTier[] }>("kyb", () => api("/api/merchant/kyb"))
  const docs = useQuery<{ documents: Doc[] }>("documents", () => api("/api/merchant/documents"))
  const [tier, setTier] = React.useState<number>(0)
  const [fields, setFields] = React.useState<Record<string, string>>({})
  const [busy, setBusy] = React.useState<string | null>(null)
  const [uploading, setUploading] = React.useState<string | null>(null)
  const [expiry, setExpiry] = React.useState<Record<string, string>>({})
  const [error, setError] = React.useState<string | null>(null)
  const seeded = React.useRef(false)

  React.useEffect(() => {
    if (app.data && !seeded.current) {
      seeded.current = true
      setTier(Number(app.data.answers?.tier) || 0)
      setFields(app.data.answers?.fields || {})
    }
  }, [app.data])

  if (!merchant) return null
  const editable = ["draft", "rejected"].includes(merchant.status)
  const selected = kyb.data?.tiers.find((x) => x.tier === tier)
  const done = (key: string) => app.data?.checklist.find((i) => i.key === key)?.done
  const run = async (name: string, fn: () => Promise<void>) => {
    setBusy(name); setError(null)
    try { await fn() } catch (e) { setError(errText(e instanceof ApiError ? e.code : undefined)) } finally { setBusy(null) }
  }

  const saveAnswers = () => run("answers", async () => {
    await api("/api/merchant/application", { method: "PUT", json: { tier, fields } })
    await app.reload(); toast.show(t("state.saved"))
  })

  async function upload(kind: string, file: File | undefined, needsExpiry: boolean) {
    if (!file) return
    if (needsExpiry && !expiry[kind]) { setError(t("setup.doc.needDate")); return }
    setUploading(kind); setError(null)
    try {
      const res = await uploadFile(file, "document", "kyb")
      await api("/api/merchant/documents", { method: "POST", json: { kind, path: res.path, fileName: file.name, ...(expiry[kind] ? { expiresAt: expiry[kind] } : {}) } })
      await Promise.all([docs.reload(), app.reload()])
    } catch (e) { setError(errText(e instanceof ApiError ? e.code : undefined)) } finally { setUploading(null) }
  }
  const removeDoc = (id: string) => run("doc", async () => { await api(`/api/merchant/documents/${id}`, { method: "DELETE" }); await Promise.all([docs.reload(), app.reload()]) })

  const submit = () => run("submit", async () => {
    await api("/api/merchant/application", { method: "PUT", json: { tier, fields } })
    await api("/api/merchant/application", { method: "POST" })
    invalidate(); await refresh(); await app.reload()
    toast.show(t("setup.submitted"))
  })

  const listingHref = merchant.type === "store" ? "/catalog/new" : "/services/new"
  const today = new Date().toISOString().slice(0, 10)
  const lapsed = (x: Doc) => Boolean(x.expires_at) && x.expires_at! <= today
  const allDocs = docs.data?.documents || []
  const hasRejectedDoc = allDocs.some((x) => x.status === "rejected")
  const hasPendingDoc = allDocs.some((x) => x.status === "pending" && !lapsed(x))
  const submitted = ["in_review", "live", "paused"].includes(merchant.status)
  type Tone = "done" | "review" | "todo" | "fix"
  const docsTone: Tone = hasRejectedDoc || (!done("kyb_documents") && allDocs.some(lapsed)) ? "fix" : done("kyb_documents") ? (hasPendingDoc ? "review" : "done") : "todo"
  const rows: Array<{ key: string; title: string; meta: string; tone: Tone; href: string; optional?: boolean }> = [
    { key: "profile", title: t("setup.item.profile"), meta: t("setup.meta.profile"), tone: done("profile") ? "done" : "todo", href: "/settings?tab=business&section=profile" },
    { key: "logo", title: t("setup.item.logo"), meta: t("setup.meta.logo"), tone: done("logo") ? "done" : "todo", href: "#logo" },
    { key: "details", title: t("setup.item.details"), meta: t("setup.meta.details"), tone: done("tier") && done("kyb_fields") ? "done" : "todo", href: "#verification" },
    { key: "docs", title: t("setup.docs.title"), meta: t("setup.meta.docs"), tone: docsTone, href: "#documents" },
    { key: "listing", title: t(merchant.type === "store" ? "setup.listing.store" : "setup.listing.expert"), meta: t(merchant.type === "store" ? "setup.meta.listing.store" : "setup.meta.listing.expert"), tone: done("first_listing") ? "done" : "todo", href: listingHref },
    { key: "serve", title: t("setup.item.serve"), meta: t(merchant.type === "store" ? "setup.meta.serve.store" : "setup.meta.serve.expert"), tone: done("service_cities") ? "done" : "todo", href: merchant.type === "store" ? "/settings?tab=business&section=fulfilment" : "/settings?tab=business&section=profile", optional: merchant.type !== "store" },
    ...(merchant.type === "store" ? [{ key: "communities", title: t("profile.communities"), meta: t("setup.meta.communities"), tone: (done("communities") ? "done" : "todo") as Tone, href: "/settings?tab=business&section=profile", optional: true }] : []),
    { key: "payout", title: t("setup.item.payout"), meta: t("setup.meta.payout"), tone: done("payout") ? "done" : "todo", href: "/settings?tab=business&section=payouts", optional: true },
    { key: "submit", title: t("setup.submit.title"), meta: t("setup.meta.submit"), tone: submitted ? "done" : "todo", href: "#submit" },
  ]
  const required = rows.filter((r) => !r.optional)
  const doneCount = required.filter((r) => r.tone === "done").length
  const badge = (tone: Tone, optional?: boolean) => optional && tone === "todo" ? <StatusBadge status="draft" label={t("setup.optional")} /> : <StatusBadge status={{ done: "approved", review: "in_review", todo: "draft", fix: "rejected" }[tone]} label={t({ done: "setup.done", review: "status.in_review", todo: "setup.todo", fix: "setup.fix" }[tone])} />
  const go = (href: string) => () => document.getElementById(href.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" })

  return (
    <div className="w-full max-w-3xl">
      <SectionHeader title={t(merchant.type === "store" ? "setup.checklist.store" : "setup.checklist.expert")} description={t("setup.subtitle")} action={<StatusBadge status={merchant.status} label={t(`status.${merchant.status}`)} />} />
      {app.loading && !app.data ? <Skeleton className="h-64" /> : (
        <div className="flex flex-col gap-3.5 pb-4">
          {merchant.status === "rejected" && merchant.rejection_reason ? (
            <div className="flex flex-col gap-1 rounded-[20px] bg-destructive-surface p-4">
              <p className="text-[15px] font-semibold text-destructive-text">{t("banner.rejected.title")}</p>
              <p className="text-[13px] font-medium leading-[18px] text-destructive-text">{merchant.rejection_reason}</p>
              <Button type="button" size="sm" variant="danger-quiet" className="mt-2 w-fit" onClick={go("#documents")}>{t("setup.uploadAgain")}</Button>
            </div>
          ) : null}
          {merchant.status === "in_review" ? <Banner tone="neutral" title={t("banner.review.title")}>{t("banner.review.body")}</Banner> : null}
          {merchant.status === "live" || merchant.status === "paused" ? <Banner tone="success" title={t("setup.approved")} /> : null}
          {error ? <Banner tone="destructive" title={error} /> : null}

          <div>
            <p className="mb-1.5 text-[13px] font-medium text-ink-2">{t("setup.progress", { n: doneCount, total: required.length })}</p>
            <div className="h-1.5 rounded-[3px] bg-plate-quiet"><div className="h-1.5 rounded-[3px] bg-success" style={{ width: `${(doneCount / required.length) * 100}%` }} /></div>
          </div>

          <Group>
            {rows.map((r) => (r.href.startsWith("/") ? <Row key={r.key} title={r.title} meta={r.meta} badge={badge(r.tone, r.optional)} href={r.href} /> : <Row key={r.key} title={r.title} meta={r.meta} badge={badge(r.tone, r.optional)} onClick={go(r.href)} />))}
          </Group>

          <div id="logo" className="scroll-mt-4">
            <Group title={t("setup.item.logo")}>
              <div className="p-4"><ImageUpload className="max-w-[160px]" aspect="aspect-square" folder="logo" label={t("setup.logo.upload")} value={merchant.logo_url} onChange={async (url) => { await api("/api/merchant/profile", { method: "PATCH", json: { logo_url: url } }); await refresh() }} /></div>
            </Group>
          </div>

          <div id="verification" className="flex scroll-mt-4 flex-col gap-3">
            <div>
              <h2 className="px-4 pb-2 text-xs font-semibold uppercase tracking-[.04em] text-ink-2">{t("setup.verify.title")}</h2>
              <p className="px-4 text-[13px] leading-[18px] text-ink-2">{t("setup.verify.body")}</p>
            </div>
            <div className="flex flex-col gap-3" role="radiogroup" aria-label={t("setup.verify.tier")}>
              {kyb.data?.tiers.map((x) => <PayTile key={x.tier} icon="shield" title={t("setup.tier.title", { n: x.tier, label: x.label })} meta={t(x.tier === 1 ? "setup.tier1.body" : "setup.tier2.body")} selected={tier === x.tier} disabled={!editable} onSelect={() => setTier(x.tier)} />)}
            </div>
            {selected && selected.requirements.fields.length ? (
              <Group title={t("setup.details.title")}>
                {selected.requirements.fields.map((f) => (
                  <FieldRow key={f.key}><Field label={f.label} required={f.required}><Input disabled={!editable} value={fields[f.key] || ""} onChange={(e) => setFields((p) => ({ ...p, [f.key]: e.target.value }))} /></Field></FieldRow>
                ))}
              </Group>
            ) : null}
          </div>

          {selected ? (
            <div id="documents" className="scroll-mt-4">
              <Group title={t("setup.docs.title")} footer={t("setup.docs.note")}>
                {selected.requirements.documents.map((d) => {
                  const mine = allDocs.filter((x) => x.kind === d.kind)
                  const current = mine.some((x) => x.status !== "rejected" && !lapsed(x))
                  const stale = !current && mine.some((x) => x.status !== "rejected" && lapsed(x))
                  const meta = [t(d.required ? "setup.required" : "setup.optional"), d.expires ? t("setup.doc.hasExpiry") : null].filter(Boolean).join(" · ")
                  return (
                    <div key={d.kind}>
                      <Row
                        icon="receipt"
                        title={d.label}
                        meta={meta}
                        trail={editable ? (
                          <label className={cn("inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-input-edge bg-white px-3.5 text-sm font-semibold text-ink hover:bg-plate-quiet focus-within:ring-[3px] focus-within:ring-ring/50", uploading === d.kind && "opacity-60")}>
                            <Upload className="size-4" aria-hidden />{uploading === d.kind ? t("state.loading") : t("action.upload")}
                            <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" onChange={(e) => { void upload(d.kind, e.target.files?.[0], d.expires); e.target.value = "" }} />
                          </label>
                        ) : undefined}
                      />
                      <div className="space-y-2 px-4 pb-3 empty:hidden">
                        {d.expires && editable ? (
                          <div className="max-w-[220px]"><Field label={t("setup.doc.expiry")}><Input type="date" min={new Date(Date.now() + 864e5).toISOString().slice(0, 10)} value={expiry[d.kind] || ""} onChange={(e) => setExpiry((p) => ({ ...p, [d.kind]: e.target.value }))} /></Field></div>
                        ) : null}
                        {mine.length === 0 && d.required ? <p className="text-[13px] font-medium text-ink-2">{t("setup.doc.missing")}</p> : null}
                        {stale ? <p className="text-[13px] font-medium text-destructive-text">{t("setup.doc.lapsed")}</p> : null}
                        {mine.map((m) => (
                          <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 text-[13px] font-medium">
                            <span className="min-w-0 break-words text-ink-2">{m.file_name || m.kind}{m.expires_at ? ` · ${t("setup.doc.expiresOn", { date: m.expires_at })}` : ""}</span>
                            <span className="flex shrink-0 items-center gap-2">
                              <StatusBadge status={lapsed(m) ? "rejected" : m.status === "pending" ? "in_review" : m.status} label={t(lapsed(m) ? "doc.expired" : `doc.${m.status}`)} />
                              {m.status !== "approved" && editable ? <button type="button" onClick={() => removeDoc(m.id)} aria-label={t("action.remove")} className="flex size-9 items-center justify-center rounded-full text-destructive-text hover:bg-destructive-surface"><Trash2 className="size-4" /></button> : null}
                            </span>
                            {m.status === "rejected" && m.reason ? <p className="basis-full text-destructive-text">{m.reason}</p> : null}
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </Group>
            </div>
          ) : null}

          <Group title={t(merchant.type === "store" ? "setup.listing.store" : "setup.listing.expert")} footer={t("setup.listing.body")}>
            <Row icon="plus" title={t(merchant.type === "store" ? "setup.listing.addProduct" : "setup.listing.addService")} href={listingHref} chevron />
          </Group>

          {editable ? (
            <StickyBar shell note={t(app.data?.ready ? "setup.submit.ready" : "setup.submit.notReady")}>
              <Button type="button" size="lg" variant="secondary" onClick={saveAnswers} busy={busy === "answers"}>{t("action.save")}</Button>
              <Button type="button" size="lg" onClick={submit} busy={busy === "submit"} disabled={!tier || !app.data?.ready}>{t("setup.submit.cta")}</Button>
            </StickyBar>
          ) : null}
          <div id="submit" />
        </div>
      )}
    </div>
  )
}
