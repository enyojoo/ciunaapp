"use client"

import { useState, useEffect, useRef, useLayoutEffect, useCallback } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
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
import { Textarea } from "@/components/ui/textarea"
import { Search, Eye, User, Mail, Phone, Download, Check, X, ShieldCheck } from "lucide-react"
import { KYCSubmission } from "@/lib/kyc-service"
import { getIdTypeLabel } from "@/lib/country-id-types"
import { countryService, getCountryFlag } from "@/lib/country-service"
import { supabase } from "@/lib/supabase"
import { officeFetch } from "@/lib/api-client"
import { OfficeComplianceSkeleton } from "@/components/office-compliance-skeleton"
import { useOfficeData } from "@/hooks/use-office-data"
import {
  loadOfficeComplianceKycRows,
  getOfficeComplianceKycClientBootstrap,
  type OfficeComplianceKycUser,
} from "@/lib/office-compliance-cache"
import { OFFICE_UI_CACHE_TTL_MS } from "@/lib/office-ui-cache"

type ComplianceKycUser = OfficeComplianceKycUser

function Pill({ className, children }: { className: string; children: React.ReactNode }) {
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
    return { label: "Rejected", badgeClass: "bg-destructive-surface text-destructive-text" }
  }
  if (i?.status === "approved" && a?.status === "approved") {
    return { label: "Verified", badgeClass: "bg-success-surface text-success-text" }
  }
  if (submissionStatusActive(i?.status) || submissionStatusActive(a?.status)) {
    return { label: "In review", badgeClass: "bg-warning-surface text-warning-text" }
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
  const [userDetailsDialogOpen, setUserDetailsDialogOpen] = useState(false)
  const [countries, setCountries] = useState<{ code: string; name: string; flag_emoji?: string }[]>([])
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const [noticeDialog, setNoticeDialog] = useState<{
    open: boolean
    title: string
    message: string
    type: "success" | "error"
  }>({ open: false, title: "", message: "", type: "success" })

  const [reviewDialogOpen, setReviewDialogOpen] = useState(false)
  const [selectedSubmission, setSelectedSubmission] = useState<KYCSubmission | null>(null)
  const [reviewStatus, setReviewStatus] = useState<"approved" | "rejected">("approved")
  const [rejectionReason, setRejectionReason] = useState("")
  const [updating, setUpdating] = useState(false)

  const rowsRef = useRef(rows)
  rowsRef.current = rows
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
        title: "Could not load KYC",
        message: error instanceof Error ? error.message : "Unknown error",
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
          else setDocError("No document URL returned.")
        } else {
          const errorData = await response.json().catch(() => ({ error: "Unknown error" }))
          setDocError(`Failed to access document: ${errorData.error || response.statusText}`)
        }
      } catch (error: unknown) {
        setDocError(error instanceof Error ? error.message : "Failed to access document")
      }
    } else {
      window.open(filePathOrUrl, "_blank")
    }
  }

  const getSubmissionStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return <Pill className="bg-success-surface text-success-text"><Check className="mr-1 size-3" aria-hidden />Approved</Pill>
      case "in_review":
        return <Pill className="bg-warning-surface text-warning-text">In review</Pill>
      case "rejected":
        return <Pill className="bg-destructive-surface text-destructive-text"><X className="mr-1 size-3" aria-hidden />Rejected</Pill>
      default:
        return <Pill className="bg-neutral-surface text-neutral-text">Pending</Pill>
    }
  }

  const handleReviewSubmit = async () => {
    if (!selectedSubmission) return
    setUpdating(true)
    setReviewError(null)
    try {
      const response = await officeFetch("/api/admin/kyc", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: selectedSubmission.id,
          status: reviewStatus,
          rejectionReason: reviewStatus === "rejected" ? rejectionReason : undefined,
        }),
      })
      if (response.ok) {
        const updated = await loadData({ showLoading: false, force: true })
        if (selectedRow) {
          const next = updated.find((r) => r.userId === selectedRow.userId)
          if (next) setSelectedRow(next)
        }
        setReviewDialogOpen(false)
        setSelectedSubmission(null)
        setRejectionReason("")
      } else {
        const err = await response.json().catch(() => ({}))
        setReviewError(err.error || "Could not update submission")
      }
    } catch (e) {
      setReviewError(e instanceof Error ? e.message : "Unknown error")
    } finally {
      setUpdating(false)
    }
  }

  const openReview = (submission: KYCSubmission) => {
    setSelectedSubmission(submission)
    setReviewStatus("approved")
    setRejectionReason("")
    setReviewError(null)
    setReviewDialogOpen(true)
  }

  const getCountryName = (code?: string) => {
    if (!code) return "-"
    const country = countries.find((c) => c.code === code)
    const flag = country ? getCountryFlag(code) : ""
    return country ? `${flag} ${country.name}` : code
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

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader title="Compliance" description="Each customer's identity and address checks in one place. Open a row to read the documents and decide." />

        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <div className="min-w-0 flex-1 basis-64 space-y-1">
            <Label htmlFor="compliance-search" className="text-xs font-normal text-muted-foreground">Search</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4" aria-hidden />
              <Input
                id="compliance-search"
                placeholder="Name, email or user ID"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-10 pl-9"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="compliance-status" className="text-xs font-normal text-muted-foreground">Status</Label>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger id="compliance-status" className="h-10 w-full sm:w-[220px]">
                <SelectValue placeholder="Filter" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="verified">Verified (both)</SelectItem>
                <SelectItem value="in_review">In review / pending</SelectItem>
                <SelectItem value="pending">Submission pending</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {(searchTerm || statusFilter !== "all") && (
            <Button variant="ghost" className="h-10" onClick={() => { setSearchTerm(""); setStatusFilter("all") }}>
              <X aria-hidden />Clear
            </Button>
          )}
        </div>

        {loadFailed && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
            <span>Could not load KYC submissions.</span>
            <Button size="sm" variant="outline" onClick={() => void loadData({ showLoading: true, force: true })}>Retry</Button>
          </div>
        )}
        {docError && <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{docError}</p>}

        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Overall</TableHead>
                <TableHead className="text-right"><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredRows.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={4}>
                    <EmptyState
                      icon={ShieldCheck}
                      title={rows.length === 0 ? "No KYC submissions yet" : "No submissions match"}
                      hint={rows.length === 0 ? "Customers who send identity or address documents appear here." : "Change or clear the filters to see more."}
                    />
                  </TableCell>
                </TableRow>
              ) : (
                filteredRows.map((row) => {
                  const o = getOverallRowSummary(row)
                  return (
                    <TableRow key={row.userId}>
                      <TableCell className="max-w-[16rem] truncate font-medium" title={displayName(row)}>{displayName(row)}</TableCell>
                      <TableCell className="max-w-[16rem] truncate text-sm text-muted-foreground" title={row.email || undefined}>
                        {row.email || "—"}
                      </TableCell>
                      <TableCell>
                        <Pill className={o.badgeClass}>{o.label}</Pill>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="icon"
                          aria-label={`Open KYC for ${displayName(row)}`}
                          onClick={() => {
                            setSelectedRow(row)
                            setUserDetailsDialogOpen(true)
                          }}
                        >
                          <Eye aria-hidden />
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
          {filteredRows.length > 0 && (
            <div className="border-t px-4 py-3 text-sm text-muted-foreground tabular-nums">
              {filteredRows.length === rows.length ? `${rows.length} ${rows.length === 1 ? "customer" : "customers"}` : `${filteredRows.length} of ${rows.length} customers`}
            </div>
          )}
        </Card>

        <Dialog open={userDetailsDialogOpen} onOpenChange={setUserDetailsDialogOpen}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl" key={selectedRow?.userId}>
            <DialogHeader>
              <DialogTitle>
                KYC: {selectedRow ? displayName(selectedRow) : ""}
              </DialogTitle>
              <DialogDescription className="text-left">
                User ID: {selectedRow?.userId}
                {selectedRow?.email ? ` · ${selectedRow.email}` : ""}
              </DialogDescription>
            </DialogHeader>
            {selectedRow && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                      <User className="h-4 w-4" aria-hidden />
                      <span>Name</span>
                    </div>
                    <p className="text-base font-medium">{displayName(selectedRow)}</p>
                  </div>
                  {selectedRow.email && (
                    <div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                        <Mail className="h-4 w-4" aria-hidden />
                        <span>Email</span>
                      </div>
                      <p className="text-base">{selectedRow.email}</p>
                    </div>
                  )}
                  {selectedRow.phone && (
                    <div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                        <Phone className="h-4 w-4" aria-hidden />
                        <span>Phone</span>
                      </div>
                      <p className="text-base">{selectedRow.phone}</p>
                    </div>
                  )}
                </div>

                <div className="border-t pt-6">
                  <h3 className="text-base font-semibold mb-3">Send identity (Bitbanker)</h3>
                  {selectedRow.bitbanker?.formSnapshot ? (
                    <div className="bg-warning-surface/40 border border-warning/30 rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Pill
                          className={
                            selectedRow.bitbanker.isVerifiedForSbp
                              ? "bg-success-surface text-success-text"
                              : "bg-warning-surface text-warning-text"
                          }
                        >
                          {selectedRow.bitbanker.isVerifiedForSbp ? "Verified for Send" : "Not verified for Send"}
                        </Pill>
                        {selectedRow.bitbanker.submittedAt ? (
                          <span className="text-xs text-muted-foreground">
                            Submitted {new Date(selectedRow.bitbanker.submittedAt).toLocaleString()}
                          </span>
                        ) : null}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-sm">
                        {Object.entries(selectedRow.bitbanker.formSnapshot).map(([key, value]) => (
                          <div key={key}>
                            <span className="text-muted-foreground text-xs capitalize">{key.replace(/([A-Z])/g, " $1")}:</span>{" "}
                            <span className="font-medium break-all">{value}</span>
                          </div>
                        ))}
                      </div>
                      {selectedRow.bitbanker.clientId ? (
                        <p className="text-xs text-muted-foreground">Client ID: {selectedRow.bitbanker.clientId}</p>
                      ) : null}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                      No Bitbanker verification form on file
                    </div>
                  )}
                </div>

                <div className="border-t pt-6">
                  <h3 className="text-base font-semibold mb-3">Identity</h3>
                  {selectedRow.identity ? (
                    <div className="bg-paper border border-border rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center gap-2 justify-between">
                        <div className="flex items-center gap-2">
                          {getSubmissionStatusBadge(selectedRow.identity.status)}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {selectedRow.identity.id_document_url && (
                            <Button
                              variant="outline"
                              onClick={() => handleViewFile(selectedRow.identity!.id_document_url)}
                            >
                              <Download aria-hidden />
                              ID document
                            </Button>
                          )}
                          {selectedRow.identity.status !== "approved" &&
                            selectedRow.identity.status !== "rejected" && (
                              <Button variant="default" onClick={() => openReview(selectedRow.identity!)}>
                                Review
                              </Button>
                            )}
                        </div>
                      </div>
                      <div className="space-y-1.5 text-sm">
                        {selectedRow.identity.full_name && (
                          <div>
                            <span className="text-muted-foreground text-xs">Submitted name:</span>{" "}
                            <span className="font-medium">{selectedRow.identity.full_name}</span>
                          </div>
                        )}
                        {selectedRow.identity.date_of_birth && (
                          <div>
                            <span className="text-muted-foreground text-xs">DOB:</span>{" "}
                            {new Date(selectedRow.identity.date_of_birth).toLocaleDateString()}
                          </div>
                        )}
                        {selectedRow.identity.country_code && (
                          <div>
                            <span className="text-muted-foreground text-xs">Country:</span>{" "}
                            {getCountryName(selectedRow.identity.country_code)}
                          </div>
                        )}
                        {selectedRow.identity.id_type && (
                          <div>
                            <span className="text-muted-foreground text-xs">ID type:</span>{" "}
                            {getIdTypeLabel(selectedRow.identity.id_type)}
                          </div>
                        )}
                        {selectedRow.identity.rejection_reason && (
                          <div className="text-destructive-text text-xs">
                            Rejection: {selectedRow.identity.rejection_reason}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                      No identity submission yet
                    </div>
                  )}
                </div>

                <div className="border-t pt-6">
                  <h3 className="text-base font-semibold mb-3">Address</h3>
                  {selectedRow.address ? (
                    <div className="bg-paper border border-border rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center gap-2 justify-between">
                        <div className="flex items-center gap-2">
                          {getSubmissionStatusBadge(selectedRow.address.status)}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {selectedRow.address.address_document_url && (
                            <Button
                              variant="outline"
                              onClick={() => handleViewFile(selectedRow.address!.address_document_url)}
                            >
                              <Download aria-hidden />
                              Address document
                            </Button>
                          )}
                          {selectedRow.address.status !== "approved" &&
                            selectedRow.address.status !== "rejected" && (
                              <Button variant="default" onClick={() => openReview(selectedRow.address!)}>
                                Review
                              </Button>
                            )}
                        </div>
                      </div>
                      <div className="space-y-1.5 text-sm">
                        {selectedRow.address.country_code && (
                          <div>
                            <span className="text-muted-foreground text-xs">Country:</span>{" "}
                            {getCountryName(selectedRow.address.country_code)}
                          </div>
                        )}
                        {selectedRow.address.address && (
                          <div>
                            <span className="text-muted-foreground text-xs">Address:</span>{" "}
                            {selectedRow.address.address}
                          </div>
                        )}
                        {selectedRow.address.document_type && (
                          <div>
                            <span className="text-muted-foreground text-xs">Proof type:</span>{" "}
                            {selectedRow.address.document_type.replace(/_/g, " ")}
                          </div>
                        )}
                        {selectedRow.address.rejection_reason && (
                          <div className="text-destructive-text text-xs">
                            Rejection: {selectedRow.address.rejection_reason}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                      No address submission yet
                    </div>
                  )}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Review submission</DialogTitle>
              <DialogDescription>
                {selectedSubmission?.type === "identity" ? "Identity" : "Address"} verification
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label id="compliance-decision">Decision</Label>
                <div className="flex gap-2" role="group" aria-labelledby="compliance-decision">
                  <Button
                    variant={reviewStatus === "approved" ? "default" : "outline"}
                    aria-pressed={reviewStatus === "approved"}
                    onClick={() => setReviewStatus("approved")}
                    className="flex-1"
                    type="button"
                  >
                    <Check aria-hidden />
                    Approve
                  </Button>
                  <Button
                    variant={reviewStatus === "rejected" ? "default" : "outline"}
                    aria-pressed={reviewStatus === "rejected"}
                    onClick={() => setReviewStatus("rejected")}
                    className="flex-1"
                    type="button"
                  >
                    <X aria-hidden />
                    Reject
                  </Button>
                </div>
              </div>
              {reviewStatus === "rejected" && (
                <div className="space-y-2">
                  <Label htmlFor="compliance-reason">Rejection reason</Label>
                  <Textarea
                    id="compliance-reason"
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Tell the customer what to fix"
                    rows={3}
                  />
                  <p className="text-xs text-muted-foreground">Required. The customer sees this reason.</p>
                </div>
              )}
              {reviewError && <p className="text-sm text-destructive-text" role="alert">{reviewError}</p>}
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setReviewDialogOpen(false)
                  setSelectedSubmission(null)
                  setRejectionReason("")
                  setReviewError(null)
                }}
                type="button"
              >
                Cancel
              </Button>
              <Button
                onClick={handleReviewSubmit}
                disabled={updating || (reviewStatus === "rejected" && !rejectionReason.trim())}
                type="button"
              >
                {updating ? "Saving…" : "Submit review"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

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
                OK
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </OfficeDashboardLayout>
  )
}
