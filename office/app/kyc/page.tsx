"use client"

import { useState, useEffect } from "react"
import { Search, Download, Check, X, Eye, ShieldCheck } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { KYCSubmission } from "@/lib/kyc-service"
import { officeFetch } from "@/lib/api-client"
import { getIdTypeLabel } from "@/lib/country-id-types"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { Textarea } from "@/components/ui/textarea"

interface UserKYCData {
  userId: string
  email?: string
  identitySubmission: KYCSubmission | null
  addressSubmission: KYCSubmission | null
}

const STATUS_LABEL: Record<string, string> = { pending: "Pending", in_review: "In review", approved: "Approved", rejected: "Rejected" }
const STATUS_ICON: Record<string, typeof Check | undefined> = { approved: Check, rejected: X }

function StatusBadge({ status }: { status: string }) {
  const tone =
    status === "approved" ? "bg-success-surface text-success-text"
    : status === "in_review" ? "bg-warning-surface text-warning-text"
    : status === "rejected" ? "bg-destructive-surface text-destructive-text"
    : "bg-neutral-surface text-neutral-text"
  const Icon = STATUS_ICON[status]
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>
      {Icon ? <Icon className="size-3" aria-hidden /> : null}
      {STATUS_LABEL[status] ?? status.replace(/_/g, " ")}
    </span>
  )
}

/** One verification (identity or address) with its facts on the left and its actions in a right column. */
function SubmissionBlock({ title, empty, submission, facts, documentUrl, onOpenDocument, onReview }: {
  title: string
  empty: string
  submission: KYCSubmission | null
  facts: Array<[string, string]>
  documentUrl: string | null | undefined
  onOpenDocument: (pathOrUrl: string) => void
  onReview: (s: KYCSubmission) => void
}) {
  if (!submission) return <p className="text-sm text-muted-foreground">{empty}</p>
  const open = submission.status !== "approved" && submission.status !== "rejected"
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
      <div className="min-w-0 flex-1 basis-64 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-medium text-foreground">{title}</h3>
          <StatusBadge status={submission.status} />
        </div>
        <dl className="grid grid-cols-[max-content_1fr] gap-x-3 gap-y-1 text-sm">
          {facts.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="min-w-0 break-words text-foreground">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {documentUrl && (
          <Button variant="outline" onClick={() => onOpenDocument(documentUrl)}>
            <Download aria-hidden />
            View document
          </Button>
        )}
        {open && (
          <Button onClick={() => onReview(submission)}>
            <Eye aria-hidden />
            Review
          </Button>
        )}
      </div>
    </div>
  )
}

function StatusCell({ submission }: { submission: KYCSubmission | null }) {
  return submission ? <StatusBadge status={submission.status} /> : <span className="text-muted-foreground">Not submitted</span>
}

export default function OfficeKYCPage() {
  const [submissions, setSubmissions] = useState<KYCSubmission[]>([])
  const [userKycData, setUserKycData] = useState<Map<string, UserKYCData>>(new Map())
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reviewError, setReviewError] = useState<string | null>(null)
  const [docError, setDocError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [selectedSubmission, setSelectedSubmission] = useState<KYCSubmission | null>(null)
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false)
  const [openUserId, setOpenUserId] = useState<string | null>(null)
  const openRecord = openUserId ? userKycData.get(openUserId) ?? null : null
  const shownRecord = useLastValue(openRecord)
  const [reviewStatus, setReviewStatus] = useState<"approved" | "rejected">("approved")
  const [rejectionReason, setRejectionReason] = useState("")
  const [updating, setUpdating] = useState(false)
  useEffect(() => {
    loadSubmissions()
    
    // Auto-refresh submissions periodically
    const interval = setInterval(() => {
      loadSubmissions()
    }, 30000)
    
    return () => clearInterval(interval)
  }, [statusFilter])

  const loadSubmissions = async () => {
    try {
      const url = statusFilter === "all" 
        ? "/api/admin/kyc" 
        : `/api/admin/kyc?status=${statusFilter}`
      const response = await officeFetch(url)
      if (response.ok) {
        const data = await response.json()
        const allSubmissions = data.submissions || []
        setSubmissions(allSubmissions)
        
        // Group submissions by user and fetch user data
        const userMap = new Map<string, UserKYCData>()
        const userIds = new Set<string>(allSubmissions.map((s: KYCSubmission) => s.user_id))
        
        // Fetch user data for each user
        await Promise.all(
          Array.from(userIds).map(async (userId) => {
            try {
              const userResponse = await officeFetch(`/api/admin/users/${userId}`)
              let userData: any = null
              if (userResponse.ok) {
                userData = await userResponse.json()
              }
              
              const userSubmissions = allSubmissions.filter((s: KYCSubmission) => s.user_id === userId)
              const identitySubmission = userSubmissions.find((s: KYCSubmission) => s.type === "identity") || null
              const addressSubmission = userSubmissions.find((s: KYCSubmission) => s.type === "address") || null
              
              userMap.set(userId, {
                userId,
                email: userData?.email,
                identitySubmission,
                addressSubmission,
              })
            } catch (error) {
              console.error(`Error fetching user data for ${userId}:`, error)
              // Still add entry with available data
              const userSubmissions = allSubmissions.filter((s: KYCSubmission) => s.user_id === userId)
              userMap.set(userId, {
                userId,
                identitySubmission: userSubmissions.find((s: KYCSubmission) => s.type === "identity") || null,
                addressSubmission: userSubmissions.find((s: KYCSubmission) => s.type === "address") || null,
              })
            }
          })
        )
        
        setUserKycData(userMap)
        setLoadError(null)
      } else {
        setLoadError("Could not load KYC submissions.")
      }
    } catch (error) {
      console.error("Error loading submissions:", error)
      setLoadError("Could not load KYC submissions.")
    } finally {
      setLoading(false)
    }
  }

  const handleReview = async () => {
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
        await loadSubmissions()
        setReviewDialogOpen(false)
        setSelectedSubmission(null)
        setRejectionReason("")
      } else {
        const error = await response.json().catch(() => ({}))
        setReviewError(error.error || "Failed to update submission")
      }
    } catch (error) {
      console.error("Error updating submission:", error)
      setReviewError("Failed to update submission")
    } finally {
      setUpdating(false)
    }
  }

  const openDocument = async (filePathOrUrl: string) => {
    setDocError(null)
    const isPath = filePathOrUrl.startsWith("identity/") || filePathOrUrl.startsWith("address/")
    if (!isPath) {
      window.open(filePathOrUrl, "_blank")
      return
    }
    try {
      const response = await officeFetch(`/api/admin/kyc/documents?path=${encodeURIComponent(filePathOrUrl)}`)
      if (response.ok) {
        const { url } = await response.json()
        window.open(url, "_blank")
      } else {
        setDocError("Failed to access document. Please try again.")
      }
    } catch (error) {
      console.error("Error fetching signed URL:", error)
      setDocError("Failed to access document. Please try again.")
    }
  }

  const startReview = (s: KYCSubmission) => {
    setSelectedSubmission(s)
    setReviewStatus("approved")
    setRejectionReason("")
    setReviewError(null)
    setReviewDialogOpen(true)
  }
  const closeReview = () => {
    setReviewDialogOpen(false)
    setSelectedSubmission(null)
    setRejectionReason("")
    setReviewError(null)
  }

  // Group submissions by user for display
  const groupedByUser = Array.from(userKycData.values()).filter((userData) => {
    if (!searchTerm) return true
    const searchLower = searchTerm.toLowerCase()
    return (
      userData.userId.toLowerCase().includes(searchLower) ||
      userData.email?.toLowerCase().includes(searchLower) ||
      userData.identitySubmission?.country_code?.toLowerCase().includes(searchLower) ||
      userData.identitySubmission?.id_type?.toLowerCase().includes(searchLower) ||
      userData.addressSubmission?.document_type?.toLowerCase().includes(searchLower)
    )
  })

  const filtersActive = searchTerm !== "" || statusFilter !== "all"

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader title="KYC submissions" description="Identity and address documents customers have sent. Review each one and approve or reject it with a reason." />

        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <div className="min-w-0 flex-1 basis-64 space-y-1">
            <Label htmlFor="kyc-search" className="text-xs font-normal text-muted-foreground">Search</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                id="kyc-search"
                placeholder="User ID, email, country or document type"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-10 pl-9"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="kyc-status" className="text-xs font-normal text-muted-foreground">Status</Label>
            <Select value={statusFilter} onValueChange={(v) => { setLoading(true); setStatusFilter(v) }}>
              <SelectTrigger id="kyc-status" className="h-10 w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="in_review">In review</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {filtersActive && (
            <Button variant="ghost" className="h-10" onClick={() => { setSearchTerm(""); if (statusFilter !== "all") { setLoading(true); setStatusFilter("all") } }}>
              <X aria-hidden />Clear
            </Button>
          )}
        </div>

        {docError && <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{docError}</p>}

        {loading && userKycData.size === 0 ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading submissions">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 w-full rounded-xl" />)}
          </div>
        ) : loadError ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
            <span>{loadError}</span>
            <Button size="sm" variant="outline" onClick={() => { setLoading(true); void loadSubmissions() }}>Retry</Button>
          </div>
        ) : groupedByUser.length === 0 ? (
          <Card className="py-0">
            <EmptyState
              icon={ShieldCheck}
              title={filtersActive ? "No submissions match" : "No submissions yet"}
              hint={filtersActive ? "Change or clear the filters to see more." : "Documents customers send for verification appear here."}
            />
          </Card>
        ) : (
          <Card className="gap-0 overflow-hidden py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Identity</TableHead>
                  <TableHead>Address</TableHead>
                  <TableHead>Last submitted</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groupedByUser.map((userData) => {
                  const submitted = [userData.identitySubmission, userData.addressSubmission].map((s) => (s ? new Date(s.created_at).getTime() : 0))
                  return (
                    <RecordRow key={userData.userId} onOpen={() => { setDocError(null); setOpenUserId(userData.userId) }}>
                      <TableCell className="max-w-[18rem]">
                        <div className="truncate font-medium" title={userData.email || userData.userId}>{userData.email || userData.userId}</div>
                        <div className="truncate text-xs text-muted-foreground">User ID {userData.userId}</div>
                      </TableCell>
                      <TableCell><StatusCell submission={userData.identitySubmission} /></TableCell>
                      <TableCell><StatusCell submission={userData.addressSubmission} /></TableCell>
                      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{new Date(Math.max(...submitted)).toLocaleString()}</TableCell>
                    </RecordRow>
                  )
                })}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>

      <Dialog open={reviewDialogOpen} onOpenChange={(o) => { if (!o) closeReview(); else setReviewDialogOpen(true) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Review KYC submission</DialogTitle>
            <DialogDescription>
              {selectedSubmission?.type === "identity" ? "Identity verification" : "Address verification"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label id="kyc-decision">Decision</Label>
              <div className="flex gap-2" role="group" aria-labelledby="kyc-decision">
                <Button
                  variant={reviewStatus === "approved" ? "default" : "outline"}
                  aria-pressed={reviewStatus === "approved"}
                  onClick={() => setReviewStatus("approved")}
                  className="flex-1"
                >
                  <Check aria-hidden />
                  Approve
                </Button>
                <Button
                  variant={reviewStatus === "rejected" ? "default" : "outline"}
                  aria-pressed={reviewStatus === "rejected"}
                  onClick={() => setReviewStatus("rejected")}
                  className="flex-1"
                >
                  <X aria-hidden />
                  Reject
                </Button>
              </div>
            </div>

            {reviewStatus === "rejected" && (
              <div className="space-y-2">
                <Label htmlFor="kyc-reason">Rejection reason</Label>
                <Textarea
                  id="kyc-reason"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Tell the customer what to fix"
                  rows={3}
                />
                <p className="text-xs text-muted-foreground">The customer sees this reason.</p>
              </div>
            )}

            {reviewError && <p className="text-sm text-destructive-text" role="alert">{reviewError}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeReview}>Cancel</Button>
            <Button onClick={handleReview} disabled={updating || (reviewStatus === "rejected" && !rejectionReason)}>
              {updating ? "Updating…" : "Submit review"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Sheet
        open={Boolean(openUserId && openRecord)}
        onOpenChange={(o) => { if (!o) setOpenUserId(null) }}
        size="lg"
        title={shownRecord?.email || shownRecord?.userId || "KYC"}
        description={shownRecord ? `User ID ${shownRecord.userId}` : undefined}
      >
        {shownRecord && (() => {
              const id = shownRecord.identitySubmission
              const ad = shownRecord.addressSubmission
              const idFacts: Array<[string, string]> = []
              if (id?.country_code) idFacts.push(["Country", id.country_code])
              if (id?.id_type) idFacts.push(["ID type", getIdTypeLabel(id.id_type)])
              if (id) idFacts.push(["Submitted", new Date(id.created_at).toLocaleString()])
              if (id?.reviewed_at) idFacts.push(["Reviewed", new Date(id.reviewed_at).toLocaleString()])
              const adFacts: Array<[string, string]> = []
              if (ad?.document_type) adFacts.push(["Document", ad.document_type.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())])
              if (ad) adFacts.push(["Submitted", new Date(ad.created_at).toLocaleString()])
              if (ad?.reviewed_at) adFacts.push(["Reviewed", new Date(ad.reviewed_at).toLocaleString()])
              return (
                <div className="space-y-5">
                  {docError && <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{docError}</p>}
                  <SubmissionBlock title="Identity" empty="No identity verification submitted" submission={id} facts={idFacts} documentUrl={id?.id_document_url} onOpenDocument={openDocument} onReview={startReview} />
                  <SubmissionBlock title="Address" empty="No address verification submitted" submission={ad} facts={adFacts} documentUrl={ad?.address_document_url} onOpenDocument={openDocument} onReview={startReview} />
                </div>
              )
        })()}
      </Sheet>
    </OfficeDashboardLayout>
  )
}
