"use client"

import { StatusBadge as ToneBadge, toneOf } from "@/components/ui/status-badge"
import { useState, useEffect, useRef, useLayoutEffect, useCallback } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Label } from "@/components/ui/label"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { Textarea } from "@/components/ui/textarea"
import { Search, Download, Check, X, ShieldCheck } from "lucide-react"
import { KYCSubmission } from "@/lib/kyc-service"
import { getIdTypeLabel } from "@/lib/country-id-types"
import { supabase } from "@/lib/supabase"
import { officeFetch } from "@/lib/api-client"
import { usePermissions } from "@/lib/permissions"
import { ActionRow, Chips, GroupTitle, Row, Rows, ago } from "@/components/records/record-ui"
import { OfficeComplianceSkeleton } from "@/components/office-compliance-skeleton"
import { useOfficeData } from "@/hooks/use-office-data"
import {
  loadOfficeComplianceKycRows,
  getOfficeComplianceKycClientBootstrap,
  type OfficeComplianceKycUser,
} from "@/lib/office-compliance-cache"
import { OFFICE_UI_CACHE_TTL_MS } from "@/lib/office-ui-cache"
import { intlLocale, t, tn } from "@/lib/i18n"
import { countryService, localCountryName } from "@/lib/country-service"

type ComplianceKycUser = OfficeComplianceKycUser

function Pill({ className, children }: { className: string; children: React.ReactNode }) {
  const tone = toneOf(className)
  if (tone) return <ToneBadge tone={tone}>{children}</ToneBadge>
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${className}`}>{children}</span>
}

function submissionStatusActive(status?: string) {
  return status === "pending" || status === "in_review"
}

function getOverallRowSummary(row: ComplianceKycUser): { label: string; badgeClass: string } {
  const { identity: i, address: a } = row
  if (!i && !a) {
    return { label: "No submissions", badgeClass: "bg-neutral-surface text-neutral-text" }
  }
  if (i?.status === "rejected" || a?.status === "rejected") {
    return { label: "Rejected##compliance", badgeClass: "bg-destructive-surface text-destructive-text" }
  }
  if (i?.status === "approved" && a?.status === "approved") {
    return { label: "Verified##compliance", badgeClass: "bg-success-surface text-success-text" }
  }
  if (submissionStatusActive(i?.status) || submissionStatusActive(a?.status)) {
    return { label: "In review##compliance", badgeClass: "bg-warning-surface text-warning-text" }
  }
  if (i?.status === "approved" && !a) {
    return { label: "Address missing", badgeClass: "bg-neutral-surface text-neutral-text" }
  }
  if (!i && a?.status === "approved") {
    return { label: "Identity missing", badgeClass: "bg-neutral-surface text-neutral-text" }
  }
  return { label: "In progress", badgeClass: "bg-neutral-surface text-neutral-text" }
}

function rowMatchesStatusFilter(row: ComplianceKycUser, filter: string): boolean {
  const { identity: i, address: a } = row
  if (filter === "all") return true
  if (filter === "verified") return i?.status === "approved" && a?.status === "approved"
  if (filter === "rejected") return i?.status === "rejected" || a?.status === "rejected"
  if (filter === "in_review") {
    return submissionStatusActive(i?.status) || submissionStatusActive(a?.status)
  }
  if (filter === "pending") {
    return i?.status === "pending" || a?.status === "pending"
  }
  return true
}

export default function OfficeCompliancePage() {
  useOfficeData()
  const [bootstrapped, setBootstrapped] = useState(false)
  const [rows, setRows] = useState<ComplianceKycUser[]>([])
  const [loading, setLoading] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [docError, setDocError] = useState<string | null>(null)
  const [reviewError, setReviewError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [selectedRow, setSelectedRow] = useState<ComplianceKycUser | null>(null)
  const [sent30, setSent30] = useState<{ userId: string; text: string } | null>(null)
  const [pickedType, setPickedType] = useState<"identity" | "address">("identity")
  const { can } = usePermissions()
  const canManage = can("users.manage")
  const [userDetailsDialogOpen, setUserDetailsDialogOpen] = useState(false)
  const [countries, setCountries] = useState<{ code: string; name: string; flag_emoji?: string }[]>([])
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const [noticeDialog, setNoticeDialog] = useState<{
    open: boolean
    title: string
    message: string
    type: "success" | "error"
  }>({ open: false, title: "", message: "", type: "success" })

  const [rejectionReason, setRejectionReason] = useState("")
  const [updating, setUpdating] = useState(false)

  const rowsRef = useRef(rows)
  rowsRef.current = rows
  const shownRow = useLastValue(selectedRow)
  const selectedUserIdRef = useRef<string | null>(null)
  selectedUserIdRef.current = selectedRow?.userId ?? null

  const loadData = useCallback(async (opts?: { showLoading?: boolean; force?: boolean }): Promise<ComplianceKycUser[]> => {
    const showLoading = opts?.showLoading !== false
    const force = Boolean(opts?.force)
    try {
      if (showLoading && rowsRef.current.length === 0) {
        setLoading(true)
      }

      const nextRows = await loadOfficeComplianceKycRows(OFFICE_UI_CACHE_TTL_MS, { force })
      setLoadFailed(false)
      setRows((prev) => {
        const prevStr = JSON.stringify(prev)
        const nextStr = JSON.stringify(nextRows)
        if (prevStr === nextStr) return prev
        return nextRows
      })
      return nextRows
    } catch (error) {
      console.error("Error loading compliance KYC:", error)
      setLoadFailed(true)
      setNoticeDialog({
        open: true,
        title: t("Could not load KYC"),
        message: error instanceof Error ? error.message : t("Unknown error"),
        type: "error",
      })
      return rowsRef.current.length > 0 ? rowsRef.current : []
    } finally {
      if (showLoading) {
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    loadCountries()
  }, [])

  useLayoutEffect(() => {
    let cancelled = false
    const { rows: bootRows, hasSnapshot } = getOfficeComplianceKycClientBootstrap()
    setRows(bootRows)
    const block = bootRows.length === 0 && !hasSnapshot
    setLoading(block)
    setBootstrapped(true)
    void (async () => {
      try {
        await loadData({ showLoading: block, force: false })
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [loadData])

  useEffect(() => {
    const channel = supabase
      .channel("admin-compliance-kyc-submissions")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "kyc_submissions" },
        async () => {
          try {
            const updated = await loadData({ showLoading: false, force: true })
            const uid = selectedUserIdRef.current
            if (uid) {
              const next = updated.find((r) => r.userId === uid)
              if (next) setSelectedRow(next)
            }
          } catch (e) {
            console.error("Realtime KYC refresh failed:", e)
          }
        },
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR") {
          console.error("Admin compliance realtime error")
        }
      })

    channelRef.current = channel
    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }
    }
  }, [loadData])

  const loadCountries = async () => {
    try {
      const data = await countryService.getAll()
      setCountries(data)
    } catch (error) {
      console.error("Error loading countries:", error)
    }
  }

  const handleViewFile = async (filePathOrUrl: string | null | undefined) => {
    if (!filePathOrUrl) return
    setDocError(null)
    const isPath =
      filePathOrUrl.startsWith("identity/") || filePathOrUrl.startsWith("address/")
    if (isPath) {
      try {
        const response = await officeFetch(
          `/api/admin/kyc/documents?path=${encodeURIComponent(filePathOrUrl)}`
        )
        if (response.ok) {
          const data = await response.json()
          if (data.url) window.open(data.url, "_blank")
          else setDocError(t("No document URL returned."))
        } else {
          const errorData = await response.json().catch(() => ({ error: t("Unknown error") }))
          setDocError(t("Failed to access document: {error}", { error: errorData.error || response.statusText }))
        }
      } catch (error: unknown) {
        setDocError(error instanceof Error ? error.message : t("Failed to access document"))
      }
    } else {
      window.open(filePathOrUrl, "_blank")
    }
  }

  const getSubmissionStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return <Pill className="bg-success-surface text-success-text"><Check className="mr-1 size-3" aria-hidden />{t("Approved##kyc")}</Pill>
      case "in_review":
        return <Pill className="bg-warning-surface text-warning-text">{t("In review##kyc")}</Pill>
      case "rejected":
        return <Pill className="bg-destructive-surface text-destructive-text"><X className="mr-1 size-3" aria-hidden />{t("Rejected##kyc")}</Pill>
      default:
        return <Pill className="bg-neutral-surface text-neutral-text">{t("Pending##kyc")}</Pill>
    }
  }

  const decide = async (submission: KYCSubmission, status: "approved" | "rejected") => {
    setUpdating(true)
    setReviewError(null)
    try {
      const response = await officeFetch("/api/admin/kyc", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: submission.id,
          status,
          rejectionReason: status === "rejected" ? rejectionReason.trim() : undefined,
        }),
      })
      if (response.ok) {
        const updated = await loadData({ showLoading: false, force: true })
        const next = updated.find((r) => r.userId === selectedUserIdRef.current)
        if (next) setSelectedRow(next)
        setRejectionReason("")
      } else {
        const err = await response.json().catch(() => ({}))
        setReviewError(err.error || t("Could not update submission"))
      }
    } catch (e) {
      setReviewError(e instanceof Error ? e.message : t("Unknown error"))
    } finally {
      setUpdating(false)
    }
  }

  const openRow = (row: ComplianceKycUser) => {
    setDocError(null)
    setReviewError(null)
    setRejectionReason("")
    setPickedType(submissionStatusActive(row.identity?.status) || !submissionStatusActive(row.address?.status) ? "identity" : "address")
    setSelectedRow(row)
    setUserDetailsDialogOpen(true)
    setSent30(null)
    // Send transfers of the last 30 days, added up by currency
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    void supabase
      .from("transactions")
      .select("send_amount, send_currency, status")
      .eq("user_id", row.userId)
      .eq("transaction_source", "send")
      .gte("created_at", since)
      .then(({ data, error }) => {
        if (error) return console.error("Compliance 30-day transfers:", error)
        const totals = new Map<string, number>()
        for (const t of data || []) {
          if (["failed", "cancelled", "rejected", "refunded"].includes(t.status)) continue
          totals.set(t.send_currency, (totals.get(t.send_currency) || 0) + (Number(t.send_amount) || 0))
        }
        const text = [...totals].map(([c, v]) => t("{amount} {currency} sent", { amount: v.toLocaleString(intlLocale("en-US"), { maximumFractionDigits: 2 }), currency: c })).join(", ")
        setSent30({ userId: row.userId, text: text || t("No transfers") })
      })
  }

  const getCountryName = (code?: string) => {
    if (!code) return "-"
    const country = countries.find((c) => c.code === code)
    return country ? localCountryName(code, country.name) : code
  }

  const displayName = (row: ComplianceKycUser) => {
    const n = [row.first_name, row.last_name].filter(Boolean).join(" ").trim()
    if (n) return n
    return row.email || row.userId
  }

  const filteredRows = rows.filter((row) => {
    if (!rowMatchesStatusFilter(row, statusFilter)) return false
    if (!searchTerm.trim()) return true
    const q = searchTerm.toLowerCase()
    return (
      displayName(row).toLowerCase().includes(q) ||
      (row.email?.toLowerCase().includes(q) ?? false) ||
      row.userId.toLowerCase().includes(q)
    )
  })

  if (bootstrapped && loading && rows.length === 0) {
    return (
      <OfficeDashboardLayout>
        <OfficeComplianceSkeleton />
      </OfficeDashboardLayout>
    )
  }

  const shownName = shownRow ? displayName(shownRow) : ""
  const openSubmissions = shownRow ? [shownRow.identity, shownRow.address].filter((x): x is KYCSubmission => !!x && x.status !== "approved" && x.status !== "rejected") : []
  const current = openSubmissions.find((x) => x.type === pickedType) ?? openSubmissions[0] ?? null
  const latest = (row: ComplianceKycUser) => [row.identity, row.address].filter(Boolean).map((x) => x!.created_at).sort().pop()
  const sentence = (v: string) => v.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())

  const evidence = (label: string, sub: KYCSubmission | null, parts: Array<string | null | undefined>, url: string | null | undefined, docLabel: string) => (
    <div className="space-y-1">
      <Rows>
        <Row label={label} meta={sub ? parts.filter(Boolean).join(" · ") : t("Not submitted")}>{sub ? getSubmissionStatusBadge(sub.status) : null}</Row>
      </Rows>
      {sub?.rejection_reason ? <p className="text-xs text-destructive-text">{t("Rejection: {reason}", { reason: sub.rejection_reason })}</p> : null}
      {url ? <Button variant="outline" size="sm" onClick={() => handleViewFile(url)}><Download aria-hidden />{docLabel}</Button> : null}
    </div>
  )

  return (
    <OfficeDashboardLayout>
      <div className="space-y-4">
        <PageHeader title={t("Compliance")} />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Chips
            label={t("Status")}
            value={statusFilter}
            onChange={setStatusFilter}
            items={[
              { value: "all", label: t("All") },
              { value: "in_review", label: t("In review / pending") },
              { value: "pending", label: t("Submission pending") },
              { value: "verified", label: t("Verified (both)") },
              { value: "rejected", label: t("Rejected##compliance") },
            ]}
          />
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4" aria-hidden />
            <Label htmlFor="compliance-search" className="sr-only">{t("Search")}</Label>
            <Input id="compliance-search" placeholder={t("Name, email or user ID")} value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="h-10 pl-9" />
          </div>
        </div>

        {loadFailed && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
            <span>{t("Could not load KYC submissions.")}</span>
            <Button size="sm" variant="outline" onClick={() => void loadData({ showLoading: true, force: true })}>{t("Retry")}</Button>
          </div>
        )}
        {docError && <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{docError}</p>}

        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Customer")}</TableHead>
                <TableHead>{t("Checks")}</TableHead>
                <TableHead className="text-right">{t("Age")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredRows.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={4}>
                    <EmptyState
                      icon={ShieldCheck}
                      title={rows.length === 0 ? t("No KYC submissions yet") : t("No submissions match")}
                      hint={rows.length === 0 ? t("Customers who send identity or address documents appear here.") : t("Change or clear the filters to see more.")}
                    />
                  </TableCell>
                </TableRow>
              ) : (
                filteredRows.map((row) => {
                  const o = getOverallRowSummary(row)
                  return (
                    <RecordRow key={row.userId} onOpen={() => openRow(row)}>
                      <TableCell className="max-w-[18rem]">
                        <div className="min-w-0 break-words font-medium" title={displayName(row)}>{displayName(row)}</div>
                        <div className="min-w-0 break-words text-xs text-muted-foreground" title={row.email || undefined}>{row.email || "—"}</div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{[row.identity && t("Identity"), row.address && t("Address"), row.bitbanker && t("Send form")].filter(Boolean).join(", ") || "—"}</TableCell>
                      <TableCell className="whitespace-nowrap text-right tabular-nums">{latest(row) ? ago(latest(row)!) : "—"}</TableCell>
                      <TableCell>
                        <Pill className={o.badgeClass}>{t(o.label)}</Pill>
                      </TableCell>
                    </RecordRow>
                  )
                })
              )}
            </TableBody>
          </Table>
          {filteredRows.length > 0 && (
            <div className="border-t px-4 py-3 text-sm text-muted-foreground tabular-nums">
              {filteredRows.length === rows.length ? tn(rows.length, "{n} customer", "{n} customers", { n: rows.length }) : t("{shown} of {total} customers", { shown: filteredRows.length, total: rows.length })}
            </div>
          )}
        </Card>

        <Sheet
          open={userDetailsDialogOpen}
          onOpenChange={setUserDetailsDialogOpen}
          title={shownName}
          description={shownRow ? [shownRow.email, shownRow.phone, t("User ID {id}", { id: shownRow.userId })].filter(Boolean).join(" · ") : undefined}
          footer={current && canManage ? (
            <div className="grid w-full grid-cols-2 gap-2">
              <Button size="lg" variant="secondary" className="bg-destructive-surface text-destructive-text hover:bg-destructive-surface" disabled={updating || !rejectionReason.trim()} onClick={() => void decide(current, "rejected")}>
                <X aria-hidden />
                {t("Reject")}
              </Button>
              <Button size="lg" disabled={updating} onClick={() => void decide(current, "approved")}>
                <Check aria-hidden />
                {updating ? t("Saving…") : t("Approve")}
              </Button>
            </div>
          ) : undefined}
        >
          {shownRow && (
            <div className="space-y-5">
              {docError && <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{docError}</p>}
              <Pill className={getOverallRowSummary(shownRow).badgeClass}>{t(getOverallRowSummary(shownRow).label)}</Pill>

              <div className="space-y-2">
                <GroupTitle>{t("Evidence")}</GroupTitle>
                {evidence(t("Identity"), shownRow.identity, [
                  shownRow.identity?.full_name,
                  shownRow.identity?.date_of_birth ? t("born {date}", { date: new Date(shownRow.identity.date_of_birth).toLocaleDateString(intlLocale()) }) : null,
                  shownRow.identity?.country_code ? getCountryName(shownRow.identity.country_code) : null,
                  shownRow.identity?.id_type ? t(getIdTypeLabel(shownRow.identity.id_type)) : null,
                ], shownRow.identity?.id_document_url, t("ID document"))}
                {evidence(t("Address"), shownRow.address, [
                  shownRow.address?.address,
                  shownRow.address?.country_code ? getCountryName(shownRow.address.country_code) : null,
                  shownRow.address?.document_type ? t(sentence(shownRow.address.document_type)) : null,
                ], shownRow.address?.address_document_url, t("Address document"))}
                <Rows>
                  <Row label={t("Previous 30 days")} meta={sent30?.userId === shownRow.userId ? sent30.text : "—"} />
                  <Row label={t("Send identity (Bitbanker)")} meta={shownRow.bitbanker?.formSnapshot ? shownRow.bitbanker.submittedAt ? t("Submitted {date}", { date: new Date(shownRow.bitbanker.submittedAt).toLocaleString(intlLocale()) }) : t("Form on file") : t("No Bitbanker verification form on file")}>
                    {shownRow.bitbanker ? (
                      <Pill className={shownRow.bitbanker.isVerifiedForSbp ? "bg-success-surface text-success-text" : "bg-warning-surface text-warning-text"}>
                        {shownRow.bitbanker.isVerifiedForSbp ? t("Verified for Send") : t("Not verified for Send")}
                      </Pill>
                    ) : null}
                  </Row>
                </Rows>
                {shownRow.bitbanker?.formSnapshot ? (
                  <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
                    {Object.entries(shownRow.bitbanker.formSnapshot).map(([key, value]) => (
                      <div key={key}>
                        <dt className="text-xs capitalize text-muted-foreground">{key.replace(/([A-Z])/g, " $1")}</dt>
                        <dd className="break-all font-medium">{value}</dd>
                      </div>
                    ))}
                    {shownRow.bitbanker.clientId ? <p className="text-xs text-muted-foreground sm:col-span-2">{t("Client ID: {id}", { id: shownRow.bitbanker.clientId })}</p> : null}
                  </dl>
                ) : null}
                <ActionRow label={t("Open the customer record")} href={`/users?user=${shownRow.userId}`} />
              </div>

              {current && canManage ? (
                <div className="space-y-2">
                  {openSubmissions.length > 1 ? (
                    <Chips label={t("Submission to decide")} value={current.type} onChange={(v) => { setPickedType(v); setRejectionReason("") }} items={[{ value: "identity", label: t("Identity") }, { value: "address", label: t("Address") }]} />
                  ) : null}
                  <Label htmlFor="compliance-reason">{t("Rejection reason")}</Label>
                  <Textarea id="compliance-reason" value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} placeholder={t("Why this decision")} rows={3} />
                  <p className="text-xs text-muted-foreground">{t("Needed to reject the {type} submission. The customer sees it.", { type: t(`${current.type}##submission`) })}</p>
                  {reviewError && <p className="text-sm text-destructive-text" role="alert">{reviewError}</p>}
                </div>
              ) : null}
            </div>
          )}
        </Sheet>

        <AlertDialog
          open={noticeDialog.open}
          onOpenChange={(open) => setNoticeDialog({ ...noticeDialog, open })}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle
                className={noticeDialog.type === "success" ? "text-success-text" : "text-destructive-text"}
              >
                {noticeDialog.title}
              </AlertDialogTitle>
              <AlertDialogDescription>{noticeDialog.message}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogAction
                onClick={() => setNoticeDialog({ ...noticeDialog, open: false })}
              >
                {t("OK")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </OfficeDashboardLayout>
  )
}
