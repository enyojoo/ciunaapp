"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { AlertCircle, ArrowLeft } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { MerchantStatusBadge } from "@/components/merchants/merchant-status-badge"
import { DocumentRow, type MerchantDocument } from "@/components/merchants/document-row"
import { DecisionDialog } from "@/components/merchants/decision-dialog"
import { RelativeAge } from "@/components/merchants/relative-age"
import { api, formatDateTime, jsonBody, type MerchantRow } from "@/components/merchants/merchant-lib"
import type { KybRequirements } from "@/components/merchants/requirements-editor"
import { PickupPointsCard } from "@/components/logistics/pickup-points-card"
import { usePermissions } from "@/lib/permissions"
import { Sheet } from "@/components/ui/sheet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BLOCK, DANGER_QUIET, Fact, Group, TitleWithStatus } from "@/components/merchants/record-ui"
import { cn } from "@/lib/utils"

interface Detail {
  merchant: MerchantRow
  members: { user_id: string; role: string; users?: { email?: string; first_name?: string; last_name?: string } | null }[]
  applications: { id: string; status: string; answers: any; submitted_at: string; reviewed_at?: string | null; decision_reason?: string | null }[]
  documents: MerchantDocument[]
  kyb: { label?: string; requirements: KybRequirements } | null
  audit: { id: number; actor_kind: string; actor_id: string | null; actor_role: string | null; action: string; details: Record<string, any>; created_at: string }[]
}

type Pending =
  | { kind: "decision"; action: "reject" | "request_changes" | "suspend" }
  | { kind: "document"; docId: string }
  | null

const DIALOG_COPY = {
  reject: { title: "Reject application", confirm: "Reject", destructive: true },
  request_changes: { title: "Request changes", confirm: "Request changes", destructive: false },
  suspend: { title: "Suspend merchant", confirm: "Suspend", destructive: true },
} as const

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-0.5 py-1.5 text-sm sm:grid-cols-3 sm:gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="break-words sm:col-span-2">{children || "-"}</dd>
    </div>
  )
}

type Props =
  | { id: string; variant: "page" }
  | { id: string | null; variant: "sheet"; onClose: () => void; onChanged: () => void }

/** Pickup points and delivery requests at a glance; they are changed on the Pickup and delivery tab. */
function StoreFacts({ merchantId }: { merchantId: string }) {
  const [facts, setFacts] = useState<{ live: number; requests: boolean } | null>(null)
  useEffect(() => {
    void api<{ points?: { active: boolean }[]; deliveryRequests?: boolean }>(`/api/admin/merchants/${merchantId}/pickup-points`).then((r) => {
      if (r.ok) setFacts({ live: (r.data.points || []).filter((p) => p.active).length, requests: r.data.deliveryRequests === true })
    })
  }, [merchantId])
  if (!facts) return null
  return (
    <>
      <Fact label="Pickup points">{`${facts.live} live`}</Fact>
      <Fact label="Delivery requests">{facts.requests ? "On" : "Off"}</Fact>
    </>
  )
}

/**
 * One merchant's record. "page" is the review workspace at /merchants/[id] (application and documents beside the
 * decision); "sheet" is the same record opened over the merchants table.
 */
export function MerchantRecord(props: Props) {
  const { id } = props
  const { can } = usePermissions()
  const decide = can("merchants.review")
  const manage = can("merchants.manage")
  const [d, setD] = useState<Detail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<Pending>(null)
  const [dialogError, setDialogError] = useState<string | null>(null)
  const [team, setTeam] = useState("")
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const latestId = useRef(id)
  latestId.current = id

  const load = useCallback(async () => {
    if (!id) return
    const res = await api<Detail>(`/api/admin/merchants/${id}`)
    if (latestId.current !== id) return // a newer record was opened meanwhile
    if (res.ok) { setD(res.data); setTeam(res.data.merchant.owner_team || ""); setError(null); setLoadedFor(id) } else setError(res.error)
  }, [id])
  useEffect(() => { load() }, [load])
  // a different record opened in the sheet starts clean
  useEffect(() => { setNotice(null); setError(null); setPending(null) }, [id])

  const run = async (path: string, init: RequestInit, success: string): Promise<boolean> => {
    setBusy(true); setDialogError(null); setNotice(null)
    const res = await api(path, init)
    setBusy(false)
    if (!res.ok) { setDialogError(res.error); setError(res.error); return false }
    setError(null); setNotice(success)
    await load()
    if (props.variant === "sheet") props.onChanged()
    return true
  }

  const decision = async (action: string, reason: string, success: string) => {
    const ok = await run(`/api/admin/merchants/${id}/decision`, jsonBody("POST", { action, reason }), success)
    if (ok) setPending(null)
  }

  const docAction = async (docId: string, status: "approved" | "rejected", reason: string) => {
    const ok = await run(`/api/admin/merchants/${id}/documents/${docId}`, jsonBody("POST", { status, reason }), status === "approved" ? "Document approved." : "Document rejected.")
    if (ok) setPending(null)
  }

  // while the sheet slides out, or between two records, the last one stays on screen
  const stale = !!id && loadedFor !== id
  if (!d || stale) {
    const state = (
      <>
          {error ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
              <span>{error}</span>
              <Button variant="outline" className="h-9" onClick={() => { void load() }}>Retry</Button>
            </div>
          ) : (
            <div className="space-y-4" aria-busy="true" aria-label="Loading merchant">
              <Skeleton className="h-8 w-64" />
              <div className={props.variant === "page" ? "grid grid-cols-1 gap-4 lg:grid-cols-3" : "space-y-4"}>
                <Skeleton className="h-72 lg:col-span-2" />
                <Skeleton className="h-48" />
              </div>
            </div>
          )}
      </>
    )
    if (props.variant === "sheet") {
      return <Sheet open={!!id} onOpenChange={(o) => { if (!o) props.onClose() }} size="lg" title="Merchant">{state}</Sheet>
    }
    return (
      <div className="space-y-6">
        <Link href="/merchants" className="inline-flex min-h-10 items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" aria-hidden />Merchants
        </Link>
        {state}
      </div>
    )
  }

  const m = d.merchant
  const app = d.applications[0]
  const answers = app?.answers || {}
  const fieldDefs = d.kyb?.requirements?.fields || []
  const docDefs = d.kyb?.requirements?.documents || []
  const allApproved = d.documents.length > 0 && d.documents.every((x) => x.status === "approved")
  const missingDocs = docDefs.filter((r) => r.required && !d.documents.some((x) => x.kind === r.kind))
  const docLabel = (kind: string) => docDefs.find((r) => r.kind === kind)?.label || kind
  const inReview = m.status === "in_review"
  const missingAnswers = fieldDefs.filter((f) => f.required && !String(answers.fields?.[f.key] ?? "").trim())
  const approveBlock = !allApproved
    ? d.documents.length === 0 ? "Approve is off: no documents uploaded." : "Approve is off: approve every document first."
    : missingDocs.length > 0
      ? `Approve is off: required document missing (${missingDocs.map((x) => x.label).join(", ")}).`
      : missingAnswers.length > 0
        ? `Approve is off: required answer not provided (${missingAnswers.map((x) => x.label).join(", ")}).`
        : null

  const profileCard = (
            <Card>
              <CardHeader><CardTitle className="text-base font-semibold">Profile</CardTitle></CardHeader>
              <CardContent>
                <dl>
                  <Row label="Display name">{m.display_name}</Row>
                  <Row label="Legal name">{m.legal_name}</Row>
                  <Row label="Based in">{m.country}</Row>
                  <Row label="Operates in">{m.operating_country}</Row>
                  <Row label="Languages">{m.languages?.join(", ")}</Row>
                  <Row label="Service cities">{m.service_cities?.join(", ")}</Row>
                  <Row label="Email">{m.contact_email}</Row>
                  <Row label="Phone">{m.contact_phone}</Row>
                  <Row label="Website">{m.website}</Row>
                  <Row label="Created">{formatDateTime(m.created_at)}</Row>
                  <Row label="Submitted">{m.submitted_at ? <>{formatDateTime(m.submitted_at)} (<RelativeAge iso={m.submitted_at} warn={inReview} /> ago)</> : null}</Row>
                  <Row label="Approved">{m.approved_at ? formatDateTime(m.approved_at) : null}</Row>
                  {m.rejection_reason && <Row label="Last reason">{m.rejection_reason}</Row>}
                </dl>
              </CardContent>
            </Card>
  )
  const applicationCard = (
            <Card>
              <CardHeader>
                <CardTitle className="text-base font-semibold">
                  Application{d.kyb?.label ? ` • ${d.kyb.label}` : ""}
                  {app && <span className="ml-2 align-middle"><MerchantStatusBadge status={app.status} /></span>}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!app ? <p className="py-4 text-center text-sm text-muted-foreground">No application submitted yet.</p> : (
                  <dl>
                    <Row label="Tier">{answers.tier ? `Tier ${answers.tier}` : null}</Row>
                    {fieldDefs.map((f) => {
                      const v = String(answers.fields?.[f.key] ?? "").trim()
                      return (
                        <Row key={f.key} label={f.label}>
                          {v || (f.required ? <span className="inline-flex items-center gap-1 font-medium text-destructive-text"><AlertCircle className="h-3.5 w-3.5" aria-hidden />Required, not provided</span> : null)}
                        </Row>
                      )
                    })}
                    {fieldDefs.length === 0 && Object.entries(answers.fields || {}).map(([k, v]) => <Row key={k} label={k}>{String(v)}</Row>)}
                    {missingDocs.length > 0 && (
                      <Row label="Missing documents">
                        <span className="font-medium text-destructive-text">{missingDocs.map((x) => x.label).join(", ")}</span>
                      </Row>
                    )}
                  </dl>
                )}
              </CardContent>
            </Card>
  )
  const documentsCard = (
            <Card>
              <CardHeader><CardTitle className="text-base font-semibold">Documents</CardTitle></CardHeader>
              <CardContent>
                {d.documents.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">No documents uploaded yet.</p>}
                <div className="divide-y">
                  {d.documents.map((doc) => (
                    <DocumentRow
                      key={doc.id}
                      doc={doc}
                      label={docLabel(doc.kind)}
                      canReview={decide}
                      busy={busy}
                      onApprove={() => docAction(doc.id, "approved", "")}
                      onReject={() => { setDialogError(null); setPending({ kind: "document", docId: doc.id }) }}
                    />
                  ))}
                </div>
              </CardContent>
            </Card>
  )
  const pickupCard = m.type === "store" ? <PickupPointsCard merchantId={m.id} canManage={manage} /> : null
  const teamCard = (
            <Card>
              <CardHeader><CardTitle className="text-base font-semibold">Team</CardTitle></CardHeader>
              <CardContent>
                {d.members.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">No team members yet.</p>}
                <ul className="divide-y text-sm">
                  {d.members.map((mem) => {
                    const name = [mem.users?.first_name, mem.users?.last_name].filter(Boolean).join(" ")
                    return (
                      <li key={mem.user_id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
                        <span className="min-w-0 break-words">{name || mem.users?.email || mem.user_id}{name && mem.users?.email ? <span className="text-muted-foreground"> {"•"} {mem.users.email}</span> : null}</span>
                        <span className="capitalize text-muted-foreground">{mem.role}</span>
                      </li>
                    )
                  })}
                </ul>
              </CardContent>
            </Card>
  )
  const auditCard = (
            <Card>
              <CardHeader><CardTitle className="text-base font-semibold">Audit trail</CardTitle></CardHeader>
              <CardContent>
                {d.audit.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">No activity yet.</p>}
                <ul className="divide-y text-sm">
                  {d.audit.map((a) => (
                    <li key={a.id} className="py-2">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span><span className="font-mono text-xs">{a.action}</span>
                          <span className="text-muted-foreground"> by {a.actor_kind}{a.actor_role ? ` (${a.actor_role})` : ""}{a.actor_id ? ` ${a.actor_id.slice(0, 8)}` : ""}</span>
                        </span>
                        <span className="text-xs text-muted-foreground">{formatDateTime(a.created_at)}</span>
                      </div>
                      {a.details?.reason && <p className="text-xs text-muted-foreground">{String(a.details.reason)}</p>}
                    </li>
                  ))}
                </ul>
                <Link href={`/audit`} className="mt-3 inline-flex min-h-8 items-center text-sm text-primary-text hover:underline">Open the full audit log</Link>
              </CardContent>
            </Card>
  )
  const ownerCards = (
    <>
              {manage && (
                <Card>
                  <CardHeader><CardTitle className="text-base font-semibold">Owner team</CardTitle></CardHeader>
                  <CardContent className="flex gap-2">
                    <Input className="h-10" value={team} maxLength={40} onChange={(e) => setTeam(e.target.value)} aria-label="Owner team" />
                    <Button variant="outline" className="h-10" disabled={busy || !team.trim() || team.trim() === m.owner_team}
                      onClick={() => run(`/api/admin/merchants/${id}`, jsonBody("PATCH", { owner_team: team.trim() }), "Owner team updated.")}>
                      Save
                    </Button>
                  </CardContent>
                </Card>
              )}
              {!manage && <p className="text-xs text-muted-foreground">Owner team: {m.owner_team || "-"}</p>}

    </>
  )
  const moneyCard = (
              <Card>
                <CardHeader><CardTitle className="text-base font-semibold">Money</CardTitle></CardHeader>
                <CardContent>
                  <Link href={`/finance/merchants/${id}`} className="inline-flex min-h-10 items-center text-sm text-primary-text hover:underline">Balances, earnings and payouts</Link>
                </CardContent>
              </Card>
  )
  const banners = (
    <>
      {notice && <p className="rounded-md bg-success-surface px-3 py-2 text-sm text-success-text" role="status">{notice}</p>}
      {error && <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert"><span>{error}</span><Button variant="outline" className="h-9" onClick={() => { void load() }}>Retry</Button></div>}
    </>
  )
  const badges = <>
    <span className="capitalize">{m.type}</span>{m.kyb_tier ? ` • Tier ${m.kyb_tier}` : ""}
    {m.office_managed && <span className="ml-2 rounded-full bg-neutral-surface px-2 py-0.5 text-xs text-neutral-text">Office-managed</span>}
  </>
  const dialogs = (
    <>
      {pending?.kind === "decision" && (
        <DecisionDialog
          open
          onOpenChange={(o) => { if (!o) setPending(null) }}
          title={DIALOG_COPY[pending.action].title}
          confirmLabel={DIALOG_COPY[pending.action].confirm}
          destructive={DIALOG_COPY[pending.action].destructive}
          busy={busy}
          error={dialogError}
          onConfirm={(reason) => decision(pending.action, reason,
            pending.action === "reject" ? "Application rejected." : pending.action === "suspend" ? "Merchant suspended." : "Changes requested.")}
        />
      )}
      {pending?.kind === "document" && (
        <DecisionDialog
          open
          onOpenChange={(o) => { if (!o) setPending(null) }}
          title="Reject document"
          confirmLabel="Reject document"
          destructive
          minLength={3}
          busy={busy}
          error={dialogError}
          onConfirm={(reason) => docAction(pending.docId, "rejected", reason)}
        />
      )}
    </>
  )

  if (props.variant === "sheet") {
    const live = m.status === "live" || m.status === "paused"
    const owner = d.members.find((x) => x.role === "owner")
    const ownerName = owner ? [owner.users?.first_name, owner.users?.last_name].filter(Boolean).join(" ") || owner.users?.email : null
    const soon = Date.now() + 30 * 86_400_000
    const attention = [
      ...d.documents
        .filter((x) => x.expires_at && x.status !== "rejected" && Date.parse(`${x.expires_at}T23:59:59Z`) <= soon)
        .map((x) => {
          const days = Math.ceil((Date.parse(`${x.expires_at}T23:59:59Z`) - Date.now()) / 86_400_000)
          return { id: `exp-${x.id}`, text: days <= 0 ? `${docLabel(x.kind)} has expired` : `${docLabel(x.kind)} expires in ${days} ${days === 1 ? "day" : "days"}` }
        }),
      ...d.documents.filter((x) => x.status === "rejected").map((x) => ({ id: `rej-${x.id}`, text: `${docLabel(x.kind)} was rejected` })),
      ...missingDocs.map((x) => ({ id: `miss-${x.kind}`, text: `${x.label} is missing` })),
    ]
    return (
      <>
        <Sheet
          open={!!id}
          onOpenChange={(o) => { if (!o) props.onClose() }}
          size="md"
          title={<TitleWithStatus title={m.display_name} status={<MerchantStatusBadge status={m.status} />} />}
          description={<>{badges}{inReview && m.submitted_at ? <> {"·"} applied <RelativeAge iso={m.submitted_at} warn /> ago</> : null}</>}
          footer={
            <>
              <Button asChild variant="outline" className={BLOCK}><Link href={`/merchants/${m.id}`}>Open full page</Link></Button>
              {decide && inReview && (
                <>
                  <Button variant="ghost" className={cn(BLOCK, DANGER_QUIET)} disabled={busy} onClick={() => { setDialogError(null); setPending({ kind: "decision", action: "reject" }) }}>Reject</Button>
                  <Button variant="outline" className={BLOCK} disabled={busy} onClick={() => { setDialogError(null); setPending({ kind: "decision", action: "request_changes" }) }}>Request changes</Button>
                  <Button className={BLOCK} disabled={busy || !!approveBlock} onClick={() => decision("approve", "", "Merchant approved and live.")}>Approve</Button>
                </>
              )}
              {decide && live && (
                <Button variant="ghost" className={cn(BLOCK, DANGER_QUIET)} disabled={busy} onClick={() => { setDialogError(null); setPending({ kind: "decision", action: "suspend" }) }}>Suspend</Button>
              )}
              {decide && m.status === "suspended" && (
                <Button className={BLOCK} disabled={busy} onClick={() => decision("reinstate", "", "Merchant reinstated (paused).")}>Reinstate</Button>
              )}
              {decide && inReview && approveBlock && <p className="w-full text-xs text-warning-text" role="status">{approveBlock}</p>}
              {decide && inReview && <p className="w-full text-center text-xs text-muted-foreground">Every decision is logged: who, when, why.</p>}
            </>
          }
        >
          <div className="space-y-4">
            {banners}
            <Tabs defaultValue="overview" key={m.id}>
              <div className="max-w-full overflow-x-auto">
                <TabsList aria-label="Merchant record" className="flex-nowrap">
                  <TabsTrigger value="overview">Overview</TabsTrigger>
                  <TabsTrigger value="documents">Documents</TabsTrigger>
                  {m.type === "store" && <TabsTrigger value="pickup">Pickup and delivery</TabsTrigger>}
                  <TabsTrigger value="payouts">Payouts</TabsTrigger>
                  <TabsTrigger value="activity">Activity</TabsTrigger>
                </TabsList>
              </div>
              <TabsContent value="overview" className="mt-4 space-y-4">
                {!decide && <p className="rounded-md bg-neutral-surface px-3 py-2 text-xs text-neutral-text">Your role can view this merchant and its trail but not decide.</p>}
                {m.rejection_reason && ["rejected", "suspended"].includes(m.status) && (
                  <p className="rounded-md bg-neutral-surface p-2 text-xs text-neutral-text">Merchant sees: {m.rejection_reason}</p>
                )}
                <Group>
                  <Fact label="Owner">{ownerName}</Fact>
                  <Fact label="Verification">{m.kyb_tier ? `Tier ${m.kyb_tier}` : "Not verified"}</Fact>
                  <Fact label="Service cities">{m.service_cities?.join(", ") || "None listed"}</Fact>
                  {m.type === "store" && <StoreFacts key={m.id} merchantId={m.id} />}
                </Group>
                {attention.length > 0 && (
                  <Group title="Needs attention">
                    {attention.map((a) => (
                      <p key={a.id} className="flex items-center gap-3 py-2.5 text-sm font-semibold">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted"><AlertCircle className="size-4" aria-hidden /></span>
                        {a.text}
                      </p>
                    ))}
                  </Group>
                )}
                {inReview && (
                  <Group title="Documents">
                    {d.documents.length === 0 && <p className="py-3 text-sm text-muted-foreground">No documents uploaded yet.</p>}
                    {d.documents.map((doc) => (
                      <DocumentRow
                        key={doc.id}
                        doc={doc}
                        label={docLabel(doc.kind)}
                        canReview={decide}
                        busy={busy}
                        onApprove={() => docAction(doc.id, "approved", "")}
                        onReject={() => { setDialogError(null); setPending({ kind: "document", docId: doc.id }) }}
                      />
                    ))}
                  </Group>
                )}
                {profileCard}
                {teamCard}
                {ownerCards}
              </TabsContent>
              <TabsContent value="documents" className="mt-4 space-y-4">
                {applicationCard}
                {documentsCard}
              </TabsContent>
              {m.type === "store" && <TabsContent value="pickup" className="mt-4">{pickupCard}</TabsContent>}
              <TabsContent value="payouts" className="mt-4">{moneyCard}</TabsContent>
              <TabsContent value="activity" className="mt-4">{auditCard}</TabsContent>
            </Tabs>
          </div>
        </Sheet>
        {dialogs}
      </>
    )
  }

  return (
    <>
      <div className="space-y-6">
        <Link href="/merchants" className="inline-flex min-h-10 items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" aria-hidden />Merchants
        </Link>
        <PageHeader
          title={<span className="inline-flex flex-wrap items-center gap-x-3 gap-y-2 break-words">{m.display_name}<MerchantStatusBadge status={m.status} className="align-middle" /></span>}
          description={badges}
        />

        {banners}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {profileCard}
            {applicationCard}
            {documentsCard}
            {pickupCard}
            {teamCard}
            {auditCard}
          </div>

          <div className="lg:col-span-1">
            <div className="space-y-6 lg:sticky lg:top-4">
              {!decide ? (
                <p className="rounded-md bg-neutral-surface px-3 py-2 text-xs text-neutral-text">
                  Your role can view this merchant and its trail but not decide. Status: <MerchantStatusBadge status={m.status} />
                </p>
              ) : (
              <Card>
                <CardHeader><CardTitle className="text-base font-semibold">Decision</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Status</span>
                    <MerchantStatusBadge status={m.status} />
                  </div>
                  {m.rejection_reason && ["rejected", "suspended"].includes(m.status) && (
                    <p className="rounded-md bg-neutral-surface p-2 text-xs text-neutral-text">Merchant sees: {m.rejection_reason}</p>
                  )}

                  {decide && inReview && (
                    <div className="space-y-2">
                      <Button className="w-full bg-primary text-primary-foreground" disabled={busy || !!approveBlock}
                        onClick={() => decision("approve", "", "Merchant approved and live.")}>
                        Approve
                      </Button>
                      {approveBlock && <p className="text-xs text-warning-text" role="status">{approveBlock}</p>}
                      <Button variant="outline" className="w-full" disabled={busy} onClick={() => { setDialogError(null); setPending({ kind: "decision", action: "request_changes" }) }}>Request changes</Button>
                      <Button variant="destructive" className="w-full" disabled={busy} onClick={() => { setDialogError(null); setPending({ kind: "decision", action: "reject" }) }}>Reject</Button>
                    </div>
                  )}

                  {decide && (m.status === "live" || m.status === "paused") && (
                    <Button variant="destructive" className="w-full" disabled={busy} onClick={() => { setDialogError(null); setPending({ kind: "decision", action: "suspend" }) }}>Suspend</Button>
                  )}
                  {decide && m.status === "suspended" && (
                    <Button className="w-full bg-primary text-primary-foreground" disabled={busy} onClick={() => decision("reinstate", "", "Merchant reinstated (paused).")}>Reinstate</Button>
                  )}
                  {decide && !inReview && !["live", "paused", "suspended"].includes(m.status) && (
                    <p className="text-xs text-muted-foreground">No decision is pending.</p>
                  )}
                </CardContent>
              </Card>
              )}

              {ownerCards}
              {moneyCard}
            </div>
          </div>
        </div>
      </div>
      {dialogs}
    </>
  )
}
