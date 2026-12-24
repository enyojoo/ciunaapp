"use client"

import { useState, useEffect } from "react"
import { Search, Check, X, ShieldCheck, ArrowLeft, CreditCard, FileText } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { Panel, Split } from "@/components/office/panel"
import { EmptyState } from "@/components/office/empty-state"
import { Chips, Country, GroupTitle, Row, Rows, ago, useCountryName } from "@/components/records/record-ui"
import { KYCSubmission } from "@/lib/kyc-service"
import { officeFetch } from "@/lib/api-client"
import { getIdTypeLabel } from "@/lib/country-id-types"
import { usePermissions } from "@/lib/permissions"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

interface UserKYCData {
  userId: string
  email?: string
  name?: string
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

/** Reasons the customer reads exactly as written. "Own words" keeps the free text. */
const REASONS: Record<"identity" | "address", string[]> = {
  identity: [
    "The document photo is blurry. Retake it on a flat surface in good light.",
    "Part of the document is cut off or covered. Send a photo of the whole page.",
    "The document has expired. Send a current one.",
  ],
  address: [
    "The address proof is hard to read. Send a clear photo or the original file.",
    "The name or address on the document does not match what you entered.",
    "This type of document cannot be used as proof of address. Send a different one.",
  ],
}

const isOpen = (s: KYCSubmission | null): boolean => !!s && s.status !== "approved" && s.status !== "rejected"
const sentence = (v: string) => v.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())

/** A document slot: opens the file when there is one, says so when there is not. */
function DocumentTile({ icon: Icon, label, url, onOpen }: { icon: typeof FileText; label: string; url?: string | null; onOpen: (u: string) => void }) {
  const cls = "flex min-h-40 w-full flex-col items-center justify-center gap-2 rounded-2xl bg-muted p-4 text-center text-[13px] font-medium"
  const body = (
    <>
      <Icon className="size-6 text-muted-foreground" aria-hidden />
      <span>{label}</span>
    </>
  )
  if (!url) return <div className={cn(cls, "text-muted-foreground")}>{body}<span>Not submitted</span></div>
  return (
    <button type="button" onClick={() => onOpen(url)} className={cn(cls, "outline-none hover:bg-neutral-surface focus-visible:ring-2 focus-visible:ring-ring")}>
      {body}
      <span className="font-semibold text-primary-text">View document</span>
    </button>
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
  const [openUserId, setOpenUserId] = useState<string | null>(null)
  const [pickedType, setPickedType] = useState<"identity" | "address">("identity")
  const [reason, setReason] = useState<number | "own" | null>(null)
  const [ownReason, setOwnReason] = useState("")
  const [updating, setUpdating] = useState(false)
  const [sendCheck, setSendCheck] = useState<Map<string, boolean>>(new Map())
  const { can } = usePermissions()
  const canManage = can("users.manage")
  const countryName = useCountryName()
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
        setSendCheck(new Map((data.bitbanker || []).map((b: any) => [b.user_id, Boolean(b.is_verified_for_sbp)])))
        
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
                name: [userData?.first_name, userData?.last_name].filter(Boolean).join(" ") || undefined,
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

  const review = async (submission: KYCSubmission, status: "approved" | "rejected", rejectionReason?: string) => {
    setUpdating(true)
    setReviewError(null)
    try {
      const response = await officeFetch("/api/admin/kyc", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId: submission.id, status, rejectionReason }),
      })

      if (response.ok) {
        await loadSubmissions()
        setReason(null)
        setOwnReason("")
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

  const openRecord = openUserId ? userKycData.get(openUserId) ?? null : null
  const open = (userId: string) => {
    const r = userKycData.get(userId)
    setPickedType(r && !isOpen(r.identitySubmission) && isOpen(r.addressSubmission) ? "address" : "identity")
    setReason(null)
    setOwnReason("")
    setReviewError(null)
    setDocError(null)
    setOpenUserId(userId)
  }

  // Group submissions by user for display
  const groupedByUser = Array.from(userKycData.values()).filter((userData) => {
    if (!searchTerm) return true
    const searchLower = searchTerm.toLowerCase()
    return (
      userData.userId.toLowerCase().includes(searchLower) ||
      userData.name?.toLowerCase().includes(searchLower) ||
      userData.email?.toLowerCase().includes(searchLower) ||
      userData.identitySubmission?.country_code?.toLowerCase().includes(searchLower) ||
      userData.identitySubmission?.id_type?.toLowerCase().includes(searchLower) ||
      userData.addressSubmission?.document_type?.toLowerCase().includes(searchLower)
    )
  })

  const filtersActive = searchTerm !== "" || statusFilter !== "all"

  if (openRecord) {
    const identity = openRecord.identitySubmission
    const address = openRecord.addressSubmission
    const type = pickedType === "address" && address ? "address" : identity ? "identity" : "address"
    const current = type === "identity" ? identity : address
    const waiting = Array.from(userKycData.values())
      .flatMap((u) => [u.identitySubmission, u.addressSubmission].filter((x): x is KYCSubmission => isOpen(x)))
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    const position = current ? waiting.findIndex((w) => w.id === current.id) : -1
    const rejection = reason === "own" ? ownReason.trim() : reason === null ? "" : REASONS[type][reason]!
    const bitbanker = sendCheck.get(openRecord.userId)
    const facts: Array<[string, React.ReactNode]> = []
    if (identity?.country_code) facts.push(["Country", <Country key="c" code={identity.country_code} name={countryName(identity.country_code)} />])
    if (identity?.id_type) facts.push(["ID type", getIdTypeLabel(identity.id_type)])
    if (identity?.full_name) facts.push(["Name on document", identity.full_name])
    if (identity?.date_of_birth) facts.push(["Date of birth", new Date(identity.date_of_birth).toLocaleDateString()])
    if (address?.document_type) facts.push(["Address proof", sentence(address.document_type)])
    if (address?.address) facts.push(["Address", address.address])
    return (
      <OfficeDashboardLayout>
        <div className="space-y-4">
          <PageHeader
            title="KYC review"
            description={[
              openRecord.name || openRecord.email || openRecord.userId,
              openRecord.name ? openRecord.email : null,
              current ? `submitted ${ago(current.created_at)} ago` : null,
              position >= 0 ? `queue position ${position + 1} of ${waiting.length}` : null,
            ].filter(Boolean).join(" · ")}
            actions={
              <>
                {current ? <StatusBadge status={current.status} /> : null}
                <Button variant="outline" onClick={() => setOpenUserId(null)}>
                  <ArrowLeft aria-hidden />
                  All submissions
                </Button>
              </>
            }
          />
          {docError && <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{docError}</p>}
          <Split>
            <Panel title="Documents">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <DocumentTile icon={CreditCard} label={identity?.id_type ? getIdTypeLabel(identity.id_type) : "Identity document"} url={identity?.id_document_url} onOpen={openDocument} />
                <DocumentTile icon={FileText} label="Address proof" url={address?.address_document_url} onOpen={openDocument} />
              </div>
              {facts.length ? <Rows>{facts.map(([k, v]) => <Row key={k} label={k}>{v}</Row>)}</Rows> : null}
              <Rows>
                <Row label="Identity">{identity ? <StatusBadge status={identity.status} /> : <span className="text-muted-foreground">Not submitted</span>}</Row>
                <Row label="Address">{address ? <StatusBadge status={address.status} /> : <span className="text-muted-foreground">Not submitted</span>}</Row>
              </Rows>
              {bitbanker !== undefined ? (
                <div>
                  <GroupTitle>Automated checks</GroupTitle>
                  <Rows>
                    <Row label="Send verification" meta="Bitbanker"><StatusBadge status={bitbanker ? "approved" : "pending"} /></Row>
                  </Rows>
                </div>
              ) : null}
            </Panel>

            <Panel title="Decision">
              {isOpen(identity) && isOpen(address) ? (
                <Chips label="Submission to decide" value={type} onChange={(v) => { setPickedType(v); setReason(null); setReviewError(null) }} items={[{ value: "identity", label: "Identity" }, { value: "address", label: "Address" }]} />
              ) : null}
              {!isOpen(current) ? (
                <div className="space-y-1 text-sm">
                  <p>Nothing to decide: this {type} submission is {current?.status ?? "missing"}{current?.reviewed_at ? `, reviewed ${new Date(current.reviewed_at).toLocaleString()}` : ""}.</p>
                  {current?.rejection_reason ? <p className="text-muted-foreground">Reason shown to the customer: {current.rejection_reason}</p> : null}
                </div>
              ) : !canManage ? (
                <p className="text-sm text-muted-foreground">Your role can read submissions but not decide them.</p>
              ) : (
                <>
                  <fieldset className="space-y-2">
                    <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Reason shown to the customer, word for word</legend>
                    {[...REASONS[type], "Write your own reason"].map((text, i) => {
                      const value = i < REASONS[type].length ? i : "own"
                      return (
                        <label key={text} className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border p-3 text-sm font-semibold", reason === value && "border-ink")}>
                          <input type="radio" name="kyc-reason" checked={reason === value} onChange={() => setReason(value)} className="mt-0.5 size-4 accent-ink" />
                          <span>{text}</span>
                        </label>
                      )
                    })}
                  </fieldset>
                  {reason === "own" && (
                    <div className="space-y-2">
                      <Label htmlFor="kyc-reason">Rejection reason</Label>
                      <Textarea id="kyc-reason" value={ownReason} onChange={(e) => setOwnReason(e.target.value)} placeholder="Tell the customer what to fix" rows={3} />
                    </div>
                  )}
                  {reviewError && <p className="text-sm text-destructive-text" role="alert">{reviewError}</p>}
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="secondary" size="lg" className="bg-destructive-surface text-destructive-text hover:bg-destructive-surface" disabled={updating || !rejection} onClick={() => void review(current!, "rejected", rejection)}>
                      <X aria-hidden />
                      Reject
                    </Button>
                    <Button size="lg" disabled={updating} onClick={() => void review(current!, "approved")}>
                      <Check aria-hidden />
                      {updating ? "Updating…" : "Approve"}
                    </Button>
                  </div>
                  <p className="text-center text-xs text-muted-foreground">Logged: who and when. A rejection reason is saved with the submission.</p>
                </>
              )}
            </Panel>
          </Split>
        </div>
      </OfficeDashboardLayout>
    )
  }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-4">
        <PageHeader title="KYC submissions" />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Chips
            label="Status"
            value={statusFilter}
            onChange={(v) => { if (v !== statusFilter) { setLoading(true); setStatusFilter(v) } }}
            items={[
              { value: "all", label: "All" },
              { value: "pending", label: "Pending" },
              { value: "in_review", label: "In review" },
              { value: "approved", label: "Approved" },
              { value: "rejected", label: "Rejected" },
            ]}
          />
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Label htmlFor="kyc-search" className="sr-only">Search</Label>
            <Input id="kyc-search" placeholder="Name, email, user ID or document" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="h-10 pl-9" />
          </div>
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
                    <TableRow key={userData.userId} tabIndex={0} className="cursor-pointer focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" onClick={() => open(userData.userId)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(userData.userId) } }}>
                      <TableCell className="max-w-[18rem]">
                        <div className="truncate font-medium" title={userData.name || userData.email || userData.userId}>{userData.name || userData.email || userData.userId}</div>
                        <div className="truncate text-xs text-muted-foreground">{userData.name && userData.email ? userData.email : `User ID ${userData.userId}`}</div>
                      </TableCell>
                      <TableCell><StatusCell submission={userData.identitySubmission} /></TableCell>
                      <TableCell><StatusCell submission={userData.addressSubmission} /></TableCell>
                      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{new Date(Math.max(...submitted)).toLocaleString()}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>

    </OfficeDashboardLayout>
  )
}
