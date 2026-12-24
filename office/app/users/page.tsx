"use client"

import { useState, useEffect, useRef } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { ActionRow, Chips, Country, GroupTitle, Initials, Row, Rows, useCountryName } from "@/components/records/record-ui"
import { api } from "@/components/merchants/merchant-lib"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Search,
  Download,
  MoreHorizontal,
  CheckCircle,
  Clock,
  Ban,
  Gauge,
  Lock,
  ShieldCheck,
  Users,
  UserX,
  X,
} from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { supabase } from "@/lib/supabase"
import { roundMoney } from "@/utils/currency"
import { useOfficeData } from "@/hooks/use-office-data"
import { officeFetch } from "@/lib/api-client"
import { usePermissions } from "@/lib/permissions"
import { EmailChanges } from "@/components/users/email-changes"
import { officeDataStore, calculateUserVolume } from "@/lib/office-data-store"
import { OfficeUsersSkeleton } from "@/components/office-users-skeleton"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/lib/auth-context"

interface UserData {
  id: string
  email: string
  first_name: string
  middle_name?: string
  last_name: string
  phone?: string
  date_of_birth?: string
  address?: string
  country_code?: string
  kyc_metadata?: any
  status: string
  kyc_status?: string
  kyc_rejection_reasons?: any
  email_confirmed_at?: string
  base_currency: string
  created_at: string
  last_login?: string
  totalTransactions: number
  totalVolume: number
}

interface TransactionData {
  transaction_id: string
  created_at: string
  send_currency: string
  receive_currency: string
  send_amount: number
  /** Full charge in send currency when set (hub / send with fees). */
  total_amount?: number | null
  receive_amount: number
  status: string
  transaction_source?: string | null
  hub_snapshot?: Record<string, unknown> | null
  hub_fee_amount?: number | null
  exchange_rate?: number | null
  recipient: {
    full_name: string
  }
}

export default function AdminUsersPage() {
  const { data, loading } = useOfficeData()
  const { user } = useAuth()
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [verificationFilter, setVerificationFilter] = useState("all")
  const [selectedUsers, setSelectedUsers] = useState<string[]>([])
  const [selectedUser, setSelectedUser] = useState<UserData | null>(null)
  const [userTransactions, setUserTransactions] = useState<TransactionData[]>([])
  const [detailsOpen, setDetailsOpen] = useState(false)
  const shownUser = useLastValue(selectedUser)
  const [txLoading, setTxLoading] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const { can } = usePermissions()
  const canManage = can("users.manage")
  const [completedVolumesByUserId, setCompletedVolumesByUserId] = useState<Record<string, number>>({})

  const countryName = useCountryName()
  const [volume30, setVolume30] = useState<Map<string, any[]> | null>(null)
  const [deletionIds, setDeletionIds] = useState<Set<string>>(new Set())
  const [deletionsOnly, setDeletionsOnly] = useState(false)
  const [limit, setLimit] = useState<{ currency: string; monthly_amount: number } | null>(null)
  const opened = useRef(false)

  // completed transactions of the last 30 days, all pages (the shared store only holds the latest 200)
  useEffect(() => {
    if (!user?.id) return
    let cancelled = false
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    void (async () => {
      const byUser = new Map<string, any[]>()
      for (let from = 0; ; from += 1000) {
        const { data: rows, error } = await supabase
          .from("transactions")
          .select("user_id, status, send_amount, send_currency, total_amount, reference, transaction_source")
          .eq("status", "completed")
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .range(from, from + 999)
        if (error) return console.error("Office users 30-day volume:", error)
        for (const r of rows || []) byUser.set(r.user_id, [...(byUser.get(r.user_id) || []), r])
        if ((rows?.length ?? 0) < 1000) break
      }
      if (!cancelled) setVolume30(byUser)
    })()
    return () => {
      cancelled = true
    }
  }, [data?.lastUpdated, user?.id])

  useEffect(() => {
    if (!user?.id) return
    void api<{ deletions: { user_id: string }[] }>("/api/admin/account-deletions").then((r) => {
      if (r.ok) setDeletionIds(new Set((r.data.deletions || []).map((d) => d.user_id)))
    })
  }, [user?.id])

  // the plan limit is readable by roles that manage settings; plans are not sold yet, so everyone is on Standard (level 1)
  const canSettings = can("settings.manage")
  useEffect(() => {
    if (!canSettings) return
    void api<{ limits: { level: number; currency: string; monthly_amount: number }[] }>("/api/admin/send-limits").then((r) => {
      if (r.ok) setLimit(r.data.limits?.find((l) => Number(l.level) === 1) ?? null)
    })
  }, [canSettings])

  // /users?user=<id> opens that record (used by links from a transaction)
  useEffect(() => {
    if (opened.current || !data?.users?.length) return
    const id = new URLSearchParams(window.location.search).get("user")
    const found = id ? data.users.find((u: any) => u.id === id) : null
    if (!found) return
    opened.current = true
    handleUserSelect({ ...found, totalTransactions: 0, totalVolume: 0 })
  })

  useEffect(() => {
    if (!data?.users?.length || !user?.id) return
    let cancelled = false
    officeFetch("/api/admin/users/completed-volumes")
      .then((r) => {
        if (!r.ok) throw new Error(`completed-volumes ${r.status}`)
        return r.json() as Promise<{ volumes?: Record<string, number> }>
      })
      .then((j) => {
        if (!cancelled) setCompletedVolumesByUserId(j.volumes || {})
      })
      .catch((e) => {
        console.error("Office users completed-volumes:", e)
        if (!cancelled) setCompletedVolumesByUserId({})
      })
    return () => {
      cancelled = true
    }
  }, [data?.lastUpdated, data?.users?.length, user?.id])

  // Format currency using database currencies
  const formatCurrencyFromDB = (amount: number, currencyCode: string): string => {
    const currency = data?.currencies?.find((c: any) => c.code === currencyCode)
    const symbol = currency?.symbol || currencyCode
    return `${symbol}${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }

  const formatTimestamp = (dateString: string) => {
    const date = new Date(dateString)
    const month = date.toLocaleString("en-US", { month: "short" })
    const day = date.getDate().toString().padStart(2, "0")
    const year = date.getFullYear()
    const hours = date.getHours()
    const minutes = date.getMinutes().toString().padStart(2, "0")
    const ampm = hours >= 12 ? "PM" : "AM"
    const displayHours = hours % 12 || 12
    // Format: "Nov 07, 2025 • 7:29 PM"
    return `${month} ${day}, ${year} • ${displayHours}:${minutes} ${ampm}`
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const month = date.toLocaleString("en-US", { month: "short" })
    const day = date.getDate().toString().padStart(2, "0")
    const year = date.getFullYear()
    // Format: "Nov 07, 2025"
    return `${month} ${day}, ${year}`
  }

  /** Customer charge in send currency (matches office `/transactions` total paid). */
  const totalPaidSendAmount = (tx: Pick<TransactionData, "total_amount" | "send_amount">): number => {
    const total = Number(tx.total_amount)
    if (Number.isFinite(total) && total > 0) return total
    return Number(tx.send_amount) || 0
  }

  /** Hub fee in receive (product) currency — same logic as office `/transactions` order summary. */
  const getHubFeeReceiveAmount = (tx: Pick<TransactionData, "hub_snapshot" | "receive_amount" | "exchange_rate" | "hub_fee_amount">): number => {
    const snap = tx.hub_snapshot as
      | {
          fundedAmount?: number
          feePercent?: number | null
        }
      | null
      | undefined
    const productPrice =
      snap?.fundedAmount != null && Number.isFinite(Number(snap.fundedAmount))
        ? Number(snap.fundedAmount)
        : Number(tx.receive_amount) || 0
    const pct = snap?.feePercent != null && Number.isFinite(Number(snap.feePercent)) ? Number(snap.feePercent) : null
    if (pct != null && pct > 0 && productPrice > 0) {
      return roundMoney((productPrice * pct) / 100)
    }
    const rate = Number(tx.exchange_rate) || 0
    const hubSend = Number(tx.hub_fee_amount) || 0
    if (rate > 0 && hubSend > 0) return roundMoney(hubSend * rate)
    return 0
  }

  /** Hub: product + hub fee in funded/receive currency (not product price alone). Send: corridor receive. */
  const receiveSideDisplayAmount = (tx: TransactionData): { amount: number; currency: string } => {
    if (tx.transaction_source !== "hub") {
      return { amount: Number(tx.receive_amount) || 0, currency: tx.receive_currency }
    }
    const snap = tx.hub_snapshot as { fundedAmount?: number; fundedCurrency?: string } | null | undefined
    const productPrice =
      snap?.fundedAmount != null && Number.isFinite(Number(snap.fundedAmount))
        ? Number(snap.fundedAmount)
        : Number(tx.receive_amount) || 0
    const hubFeeRecv = getHubFeeReceiveAmount(tx)
    const subtotal = roundMoney(productPrice + hubFeeRecv)
    const currency =
      typeof snap?.fundedCurrency === "string" && snap.fundedCurrency.trim()
        ? snap.fundedCurrency.trim()
        : tx.receive_currency
    return { amount: subtotal, currency }
  }

  const fetchUserTransactions = async (userId: string) => {
    setTxLoading(true)
    try {
      const { data, error } = await supabase
        .from("transactions")
        .select(`
          transaction_id,
          created_at,
          send_currency,
          receive_currency,
          send_amount,
          total_amount,
          receive_amount,
          status,
          transaction_source,
          hub_snapshot,
          hub_fee_amount,
          exchange_rate,
          recipient:recipients(full_name)
        `)
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
      // Remove .limit(20) to show all transactions

      if (error) throw error
      // Transform the data to match TransactionData interface
      const transformedData = (data || []).map((tx: any) => ({
        transaction_id: tx.transaction_id,
        created_at: tx.created_at,
        send_currency: tx.send_currency,
        receive_currency: tx.receive_currency,
        send_amount: tx.send_amount,
        total_amount: tx.total_amount ?? null,
        receive_amount: tx.receive_amount,
        status: tx.status,
        transaction_source: tx.transaction_source ?? null,
        hub_snapshot: tx.hub_snapshot ?? null,
        hub_fee_amount: tx.hub_fee_amount ?? null,
        exchange_rate: tx.exchange_rate ?? null,
        recipient: {
          full_name: Array.isArray(tx.recipient) ? tx.recipient[0]?.full_name || '' : tx.recipient?.full_name || ''
        }
      }))
      setUserTransactions(transformedData)
    } catch (err) {
      console.error("Error fetching user transactions:", err)
      setUserTransactions([])
    } finally {
      setTxLoading(false)
    }
  }

  // Match `/transactions` and `/referrals`: block only until admin shell exists — empty `users` is valid after load.
  if (loading && !data) {
    return (
      <OfficeDashboardLayout>
        <div className="space-y-6" aria-busy="true" aria-label="Loading users">
          <div className="space-y-2"><Skeleton className="h-8 w-48" /><Skeleton className="h-4 w-80 max-w-full" /></div>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      </OfficeDashboardLayout>
    )
  }

  // Ensure we have data structure even if empty
  if (!data) {
    return (
      <OfficeDashboardLayout>
        <div className="space-y-6">
          <PageHeader title="Users" description="Customer accounts, their verification and their activity." />
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
            <span>No data available. Reload the page to try again.</span>
            <Button size="sm" variant="outline" onClick={() => window.location.reload()}>Retry</Button>
          </div>
        </div>
      </OfficeDashboardLayout>
    )
  }

  // Calculate transaction stats and verification status for each user
  const usersWithStats = (data?.users || []).map((user: any) => {
    const userTransactions = (data?.transactions || []).filter((t: any) => t.user_id === user.id)
    const userExchangeRates = data?.exchangeRates || []
    const baseCurrency = user.base_currency || "NGN"

    const totalVolume =
      completedVolumesByUserId[user.id] ??
      calculateUserVolume(userTransactions, baseCurrency, userExchangeRates)
    const completedTransactions = userTransactions.filter((t: any) => t.status === "completed")

    const kycStatus = user.kyc_status || "not_started"
    const verificationStatus = kycStatus === "approved" ? "verified" : "pending"

    return {
      ...user,
      totalTransactions: completedTransactions.length,
      totalVolume,
      verificationStatus,
    }
  })

  const filteredUsers = usersWithStats.filter((user: any) => {
    const fullName = `${user.first_name} ${user.last_name}`.toLowerCase()
    const matchesSearch =
      fullName.includes(searchTerm.toLowerCase()) || user.email.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesStatus = statusFilter === "all" || user.status === statusFilter
    // Filter by provider-backed KYC status
    const kycStatus = user.kyc_status || "not_started"
    let matchesVerification = true
    if (verificationFilter !== "all") {
      if (verificationFilter === "verified") {
        matchesVerification = kycStatus === "approved"
      } else if (verificationFilter === "pending") {
        matchesVerification = kycStatus !== "approved" && kycStatus !== "rejected"
      } else if (verificationFilter === "rejected") {
        matchesVerification = kycStatus === "rejected"
      } else if (verificationFilter === "unverified") {
        matchesVerification = kycStatus === "not_started"
      } else if (verificationFilter === "in_review") {
        matchesVerification = kycStatus === "under_review" || kycStatus === "in_review"
      } else if (verificationFilter === "not_verified") {
        matchesVerification = kycStatus !== "approved"
      }
    }

    return matchesSearch && matchesStatus && matchesVerification && (!deletionsOnly || deletionIds.has(user.id))
  })

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      active: { color: "bg-success-surface text-success-text", icon: <CheckCircle className="mr-1 size-3" aria-hidden /> },
      suspended: { color: "bg-destructive-surface text-destructive-text", icon: <Ban className="mr-1 size-3" aria-hidden /> },
      inactive: { color: "bg-neutral-surface text-neutral-text", icon: <Clock className="mr-1 size-3" aria-hidden /> },
    }

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.inactive

    return (
      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${config.color}`}>
        {config.icon}
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    )
  }

  const getVerificationBadge = (user: UserData & { kyc_status?: string }) => {
    const kycStatus = user.kyc_status || "not_started"
    const status = kycStatus === "approved" ? "verified" : kycStatus === "rejected" ? "rejected" : kycStatus === "under_review" ? "in_review" : "pending"

    const statusConfig = {
      verified: { color: "bg-success-surface text-success-text", text: "Verified" },
      pending: { color: "bg-warning-surface text-warning-text", text: "Pending" },
      rejected: { color: "bg-destructive-surface text-destructive-text", text: "Rejected" },
      in_review: { color: "bg-warning-surface text-warning-text", text: "In review" },
    }

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending

    return (
      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${config.color}`}>
        {config.text}
      </span>
    )
  }

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedUsers(filteredUsers.map((u: UserData) => u.id))
    } else {
      setSelectedUsers([])
    }
  }

  const handleSelectUser = (userId: string, checked: boolean) => {
    if (checked) {
      setSelectedUsers([...selectedUsers, userId])
    } else {
      setSelectedUsers(selectedUsers.filter((id) => id !== userId))
    }
  }

  const handleStatusUpdate = async (userId: string, newStatus: string) => {
    setActionError(null)
    try {
      await officeDataStore.updateUserStatus(userId, newStatus)
      if (selectedUser?.id === userId) {
        setSelectedUser((prev) => (prev ? { ...prev, status: newStatus } : null))
      }
    } catch (err) {
      console.error("Error updating user status:", err)
      setActionError(err instanceof Error ? err.message : "Could not update the account. Try again.")
    }
  }

  const handleVerificationUpdate = async (userId: string, newStatus: string) => {
    try {
      await officeDataStore.updateUserVerification(userId, newStatus)
      if (selectedUser?.id === userId) {
        setSelectedUser((prev) => {
          // Map old verification_status to the provider-backed KYC status field
          const statusMap: Record<string, string> = {
            "verified": "approved",
            "pending": "not_started",
            "rejected": "rejected",
            "unverified": "not_started",
          }
          const nextKycStatus = statusMap[newStatus] || newStatus
          return prev ? { ...prev, kyc_status: nextKycStatus } : null
        })
      }
    } catch (err) {
      console.error("Error updating user verification:", err)
      setActionError(err instanceof Error ? err.message : "Could not update the verification. Try again.")
    }
  }

  const handleBulkStatusUpdate = async (newStatus: string) => {
    setActionError(null)
    try {
      await Promise.all(selectedUsers.map((userId) => officeDataStore.updateUserStatus(userId, newStatus)))
      setSelectedUsers([])
    } catch (err) {
      console.error("Error bulk updating user status:", err)
      setActionError(err instanceof Error ? err.message : "Could not update the selected accounts. Try again.")
    }
  }

  const handleExport = () => {
    const csvContent = [
      ["Name", "Email", "Phone", "Status", "Verification", "Registration Date", "Total Volume"].join(","),
      ...filteredUsers.map((u: UserData) =>
        [
          `${u.first_name} ${u.last_name}`,
          u.email,
          u.phone || "",
          u.status,
          u.email_confirmed_at ? "verified" : "unverified",
          formatDate(u.created_at),
          formatCurrencyFromDB(u.totalVolume, u.base_currency),
        ].join(","),
      ),
    ].join("\n")

    const blob = new Blob([csvContent], { type: "text/csv" })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "users.csv"
    a.click()
  }

  const handleUserSelect = (user: UserData) => {
    setSelectedUser(user)
    setUserTransactions([])
    setDetailsOpen(true)
    fetchUserTransactions(user.id)
  }

  // Registration analytics data
  const registrationStats = {
    totalUsers: data?.stats.totalUsers || 0,
    activeUsers: data?.stats.activeUsers || 0,
    // ID approved, to match the KYC column (the store also counts a confirmed email)
    verifiedUsers: (data?.users || []).filter((u: { kyc_status?: string }) => u.kyc_status === "approved").length,
    newThisWeek: (data?.users || []).filter(
      (u: UserData) => new Date(u.created_at).getTime() > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).getTime(),
    ).length,
  }

  const filtersActive = searchTerm !== "" || statusFilter !== "all" || verificationFilter !== "all" || deletionsOnly
  const clearFilters = () => { setSearchTerm(""); setStatusFilter("all"); setVerificationFilter("all"); setDeletionsOnly(false) }
  const allSelected = filteredUsers.length > 0 && filteredUsers.every((u: UserData) => selectedUsers.includes(u.id))
  const someSelected = selectedUsers.length > 0 && !allSelected

  const chip = deletionsOnly
    ? statusFilter === "all" && verificationFilter === "all" ? "deletions" : null
    : statusFilter === "all" && verificationFilter === "all" ? "all"
    : statusFilter === "all" && verificationFilter === "verified" ? "verified"
    : statusFilter === "all" && verificationFilter === "not_verified" ? "unverified"
    : statusFilter === "suspended" && verificationFilter === "all" ? "blocked"
    : null
  const pickChip = (c: "all" | "verified" | "unverified" | "blocked" | "deletions") => {
    setStatusFilter(c === "blocked" ? "suspended" : "all")
    setVerificationFilter(c === "verified" ? "verified" : c === "unverified" ? "not_verified" : "all")
    setDeletionsOnly(c === "deletions")
  }

  const volumeOf = (u: any) =>
    volume30 ? formatCurrencyFromDB(calculateUserVolume(volume30.get(u.id) || [], u.base_currency || "NGN", data.exchangeRates || []), u.base_currency || "NGN") : "—"

  const txStatusClass = (status: string) =>
    status === "completed" ? "bg-success-surface text-success-text" : status === "processing" ? "bg-warning-surface text-warning-text" : "bg-neutral-surface text-neutral-text"

  // same rule as the database's send_usage: Send transfers in the limit's currency since the Moscow month began
  const msk = new Date(Date.now() + 3 * 3600_000)
  const monthStart = Date.UTC(msk.getUTCFullYear(), msk.getUTCMonth(), 1) - 3 * 3600_000
  const used = limit
    ? userTransactions
        .filter((t) => t.transaction_source === "send" && t.send_currency === limit.currency && new Date(t.created_at).getTime() >= monthStart && !["failed", "cancelled", "rejected", "refunded"].includes(t.status))
        .reduce((sum, t) => sum + (Number(t.send_amount) || 0), 0)
    : 0
  const openCount = userTransactions.filter((t) => !["completed", "deposited", "failed", "cancelled", "rejected", "refunded"].includes(t.status)).length
  const shownName = shownUser ? `${shownUser.first_name ?? ""} ${shownUser.last_name ?? ""}`.trim() : ""
  const shownStats = usersWithStats.find((u: any) => u.id === shownUser?.id)

  return (
    <OfficeDashboardLayout>
      <div className="space-y-4">
        <PageHeader
          title="Users"
          actions={
            <Button onClick={handleExport} variant="outline">
              <Download aria-hidden />
              Export users
            </Button>
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Chips
            label="Quick filters"
            value={chip}
            onChange={pickChip}
            items={[
              { value: "all", label: "All" },
              { value: "verified", label: "Verified" },
              { value: "unverified", label: "Unverified" },
              { value: "blocked", label: "Blocked" },
              { value: "deletions", label: "Deletion requests" },
            ]}
          />
          <div className="flex w-full flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1 basis-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Label htmlFor="users-search" className="sr-only">Search</Label>
              <Input id="users-search" placeholder="Name or email" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="h-10 pl-9" />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger id="users-status" aria-label="Status" className="h-10 w-40">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
            <Select value={verificationFilter} onValueChange={setVerificationFilter}>
              <SelectTrigger id="users-verification" aria-label="Verification" className="h-10 w-44">
                <SelectValue placeholder="All verification" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All verification</SelectItem>
                <SelectItem value="verified">Verified</SelectItem>
                <SelectItem value="not_verified">Not verified</SelectItem>
                <SelectItem value="in_review">In review</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
                <SelectItem value="unverified">Not started</SelectItem>
              </SelectContent>
            </Select>
            {filtersActive && (
              <Button variant="ghost" className="h-10" onClick={clearFilters}>
                <X aria-hidden />Clear
              </Button>
            )}
          </div>
        </div>

        {actionError && <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{actionError}</p>}

        {/* Users table */}
        <Card className="gap-0 overflow-hidden py-0">
          {canManage && selectedUsers.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-4 py-2" role="status">
              <span className="text-sm text-foreground">{selectedUsers.length} selected</span>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => handleBulkStatusUpdate("active")}>
                  Activate
                </Button>
                <Button variant="outline" className="text-destructive-text hover:text-destructive-text" onClick={() => handleBulkStatusUpdate("suspended")}>
                  Suspend
                </Button>
                <Button variant="ghost" onClick={() => setSelectedUsers([])}>Clear selection</Button>
              </div>
            </div>
          )}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">
                  <Checkbox
                    aria-label="Select all users"
                    checked={allSelected ? true : someSelected ? "indeterminate" : false}
                    onCheckedChange={(c) => handleSelectAll(c === true)}
                  />
                </TableHead>
                <TableHead>User</TableHead>
                <TableHead>Country</TableHead>
                <TableHead>KYC</TableHead>
                <TableHead className="text-right">Volume 30d</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="w-24 text-right"><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.map((user: UserData) => (
                <RecordRow key={user.id} data-state={selectedUsers.includes(user.id) ? "selected" : undefined} onOpen={() => handleUserSelect(user)}>
                  <TableCell>
                    <Checkbox
                      aria-label={`Select ${user.first_name} ${user.last_name}`}
                      checked={selectedUsers.includes(user.id)}
                      onCheckedChange={(checked) => handleSelectUser(user.id, checked === true)}
                    />
                  </TableCell>
                  <TableCell className="max-w-[18rem]">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium" title={`${user.first_name} ${user.last_name}`}>
                        {user.first_name} {user.last_name}
                      </span>
                      {user.status !== "active" ? getStatusBadge(user.status) : null}
                    </div>
                    <div className="truncate text-xs text-muted-foreground" title={user.email}>{user.email}</div>
                  </TableCell>
                  <TableCell><Country code={user.country_code} name={countryName(user.country_code)} /></TableCell>
                  <TableCell>{getVerificationBadge(user)}</TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">{volumeOf(user)}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(user.created_at)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      {canManage ? <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="icon" aria-label={`More actions for ${user.first_name} ${user.last_name}`}>
                            <MoreHorizontal aria-hidden />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleStatusUpdate(user.id, "active")}>
                            Activate account
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive-text focus:text-destructive-text" onClick={() => handleStatusUpdate(user.id, "suspended")}>
                            Suspend account
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu> : null}
                    </div>
                  </TableCell>
                </RecordRow>
              ))}
              {filteredUsers.length === 0 && (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={7}>
                    <EmptyState
                      icon={Users}
                      title={usersWithStats.length === 0 ? "No users yet" : "No users match"}
                      hint={usersWithStats.length === 0 ? "Customers appear here once they sign up." : "Change or clear the filters to see more."}
                      action={filtersActive ? <Button variant="outline" onClick={clearFilters}>Clear filters</Button> : undefined}
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          {filteredUsers.length > 0 && (
            <div className="border-t px-4 py-3 text-sm text-muted-foreground tabular-nums">
              {filteredUsers.length === usersWithStats.length
                ? `${usersWithStats.length} ${usersWithStats.length === 1 ? "user" : "users"}`
                : `${filteredUsers.length} of ${usersWithStats.length} users`}
              {` · ${registrationStats.activeUsers} active · ${registrationStats.verifiedUsers} ID verified · ${registrationStats.newThisWeek} new this week`}
            </div>
          )}
        </Card>
      </div>

      <Sheet
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        title={
          <span className="flex items-center gap-3">
            <Initials name={shownName} />
            <span className="min-w-0">{shownName}</span>
          </span>
        }
        description={shownUser ? [shownUser.email, shownUser.phone].filter(Boolean).join(" · ") : undefined}
      >
        {shownUser && (
            <div className="space-y-6">
              {actionError && <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{actionError}</p>}
              <div className="flex flex-wrap gap-2">
                {getVerificationBadge(shownUser)}
                {getStatusBadge(shownUser.status)}
              </div>

              <div>
                <Rows>
                  {limit ? <Row label="Monthly limit" meta="Standard plan">{formatCurrencyFromDB(Number(limit.monthly_amount), limit.currency)}</Row> : null}
                  <Row label="Open transactions">{txLoading ? "—" : openCount}</Row>
                  <Row label="Transactions" meta="Completed">{shownStats?.totalTransactions ?? shownUser.totalTransactions}</Row>
                  <Row label="Total volume">{formatCurrencyFromDB(shownStats?.totalVolume ?? shownUser.totalVolume, shownUser.base_currency)}</Row>
                  <Row label="Country"><Country code={shownUser.country_code} name={countryName(shownUser.country_code)} /></Row>
                  <Row label="Base currency">{shownUser.base_currency}</Row>
                  <Row label="Registered">{formatDate(shownUser.created_at)}</Row>
                  {shownUser.last_login ? <Row label="Last login">{formatTimestamp(shownUser.last_login)}</Row> : null}
                </Rows>
                {limit && !txLoading ? (
                  <div className="mt-2 space-y-1.5">
                    <p className="text-[13px] text-muted-foreground">Used this month {formatCurrencyFromDB(used, limit.currency)}</p>
                    <div role="meter" aria-label="Monthly limit used" aria-valuemin={0} aria-valuemax={Number(limit.monthly_amount)} aria-valuenow={used} className="h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full bg-ink" style={{ width: `${Math.min(100, (used / Math.max(1, Number(limit.monthly_amount))) * 100)}%` }} />
                    </div>
                  </div>
                ) : null}
              </div>

              {detailsOpen && <EmailChanges userId={shownUser.id} />}

              <div className="divide-y">
                <ActionRow icon={ShieldCheck} label="Identity and address checks" href="/compliance" />
                {canSettings ? <ActionRow icon={Gauge} label="Send limits" meta="One limit per plan, for all customers" href="/limits" /> : null}
                {canManage ? <ActionRow icon={Lock} danger label="Suspend account" disabled={shownUser.status === "suspended"} onClick={() => handleStatusUpdate(shownUser.id, "suspended")} /> : null}
                {canManage ? <ActionRow icon={CheckCircle} label="Activate account" disabled={shownUser.status === "active"} onClick={() => handleStatusUpdate(shownUser.id, "active")} /> : null}
                {deletionIds.has(shownUser.id) ? <ActionRow icon={UserX} danger label="Process deletion request" href="/deletions" /> : null}
              </div>

              <section className="space-y-2">
                <GroupTitle>Recent transactions</GroupTitle>
                <div className="overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Transaction ID</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Currency pair</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {userTransactions.map((transaction) => (
                        <TableRow key={transaction.transaction_id}>
                          <TableCell className="font-mono text-xs">{transaction.transaction_id}</TableCell>
                          <TableCell className="whitespace-nowrap">{formatTimestamp(transaction.created_at)}</TableCell>
                          <TableCell className="whitespace-nowrap">{transaction.send_currency} → {transaction.receive_currency}</TableCell>
                          <TableCell className="whitespace-nowrap text-right tabular-nums">
                            <div className="font-medium">
                              {formatCurrencyFromDB(totalPaidSendAmount(transaction), transaction.send_currency)}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              →{" "}
                              {(() => {
                                const { amount, currency } = receiveSideDisplayAmount(transaction)
                                return formatCurrencyFromDB(amount, currency)
                              })()}
                            </div>
                          </TableCell>
                          <TableCell>
                            <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium capitalize ${txStatusClass(transaction.status)}`}>
                              {transaction.status}
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                      {txLoading && userTransactions.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={5}><Skeleton className="h-8 w-full" /></TableCell>
                        </TableRow>
                      )}
                      {!txLoading && userTransactions.length === 0 && (
                        <TableRow className="hover:bg-transparent">
                          <TableCell colSpan={5} className="py-6 text-center text-muted-foreground">
                            No transactions yet
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </section>
            </div>
        )}
      </Sheet>
    </OfficeDashboardLayout>
  )
}
