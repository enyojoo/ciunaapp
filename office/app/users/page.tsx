"use client"

import { useState, useEffect } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Search,
  Download,
  Eye,
  MoreHorizontal,
  CheckCircle,
  Clock,
  Ban,
  User,
  Mail,
  Phone,
  Users,
  X,
} from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { supabase } from "@/lib/supabase"
import { roundMoney } from "@/utils/currency"
import { useOfficeData } from "@/hooks/use-office-data"
import { officeFetch } from "@/lib/api-client"
import { officeDataStore, calculateUserVolume } from "@/lib/office-data-store"
import { OfficeUsersSkeleton } from "@/components/office-users-skeleton"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/lib/auth-context"
import { cn } from "@/lib/utils"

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
  const [txLoading, setTxLoading] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [completedVolumesByUserId, setCompletedVolumesByUserId] = useState<Record<string, number>>({})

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
      }
    }

    return matchesSearch && matchesStatus && matchesVerification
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
      setActionError("Could not update the account. Try again.")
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
      setActionError("Could not update the verification. Try again.")
    }
  }

  const handleBulkStatusUpdate = async (newStatus: string) => {
    setActionError(null)
    try {
      await Promise.all(selectedUsers.map((userId) => officeDataStore.updateUserStatus(userId, newStatus)))
      setSelectedUsers([])
    } catch (err) {
      console.error("Error bulk updating user status:", err)
      setActionError("Could not update the selected accounts. Try again.")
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
    verifiedUsers: data?.stats.verifiedUsers || 0,
    newThisWeek: (data?.users || []).filter(
      (u: UserData) => new Date(u.created_at).getTime() > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).getTime(),
    ).length,
  }

  const filtersActive = searchTerm !== "" || statusFilter !== "all" || verificationFilter !== "all"
  const clearFilters = () => { setSearchTerm(""); setStatusFilter("all"); setVerificationFilter("all") }
  const allSelected = filteredUsers.length > 0 && filteredUsers.every((u: UserData) => selectedUsers.includes(u.id))
  const someSelected = selectedUsers.length > 0 && !allSelected

  const stats: Array<{ label: string; value: number; note: string; icon: typeof User; tone: string }> = [
    { label: "Total users", value: registrationStats.totalUsers, note: `+${registrationStats.newThisWeek} this week`, icon: User, tone: "text-primary-text" },
    {
      label: "Active users",
      value: registrationStats.activeUsers,
      note: `${registrationStats.totalUsers > 0 ? Math.round((registrationStats.activeUsers / registrationStats.totalUsers) * 100) : 0}% of total`,
      icon: CheckCircle,
      tone: "text-success-text",
    },
    {
      label: "Verified users",
      value: registrationStats.verifiedUsers,
      note: `${registrationStats.totalUsers > 0 ? Math.round((registrationStats.verifiedUsers / registrationStats.totalUsers) * 100) : 0}% verified`,
      icon: CheckCircle,
      tone: "text-primary-text",
    },
    { label: "New this week", value: registrationStats.newThisWeek, note: "Last 7 days", icon: Users, tone: "text-primary-text" },
  ]

  const txStatusClass = (status: string) =>
    status === "completed" ? "bg-success-surface text-success-text" : status === "processing" ? "bg-warning-surface text-warning-text" : "bg-neutral-surface text-neutral-text"

  const Row = ({ k, children }: { k: string; children: React.ReactNode }) => (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-sm text-muted-foreground">{k}</dt>
      <dd className="min-w-0 break-words text-right text-sm">{children}</dd>
    </div>
  )

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="Users"
          description="Customer accounts, their verification status and their activity."
          actions={
            <Button onClick={handleExport} variant="outline">
              <Download aria-hidden />
              Export users
            </Button>
          }
        />

        {/* Registration analytics */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {stats.map((st) => (
            <Card key={st.label} className="gap-1 px-5 py-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">{st.label}</p>
                <st.icon className={cn("size-4", st.tone)} aria-hidden />
              </div>
              <p className="text-2xl font-semibold tabular-nums text-foreground">{st.value}</p>
              <p className="text-xs text-muted-foreground">{st.note}</p>
            </Card>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <div className="min-w-0 flex-1 basis-64 space-y-1">
            <Label htmlFor="users-search" className="text-xs font-normal text-muted-foreground">Search</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                id="users-search"
                placeholder="Name or email"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-10 pl-9"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="users-status" className="text-xs font-normal text-muted-foreground">Status</Label>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger id="users-status" className="h-10 w-40">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="users-verification" className="text-xs font-normal text-muted-foreground">Verification</Label>
            <Select value={verificationFilter} onValueChange={setVerificationFilter}>
              <SelectTrigger id="users-verification" className="h-10 w-44">
                <SelectValue placeholder="All verification" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All verification</SelectItem>
                <SelectItem value="verified">Verified</SelectItem>
                <SelectItem value="in_review">In review</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
                <SelectItem value="unverified">Not started</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {filtersActive && (
            <Button variant="ghost" className="h-10" onClick={clearFilters}>
              <X aria-hidden />Clear
            </Button>
          )}
        </div>

        {actionError && <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{actionError}</p>}

        {/* Users table */}
        <Card className="gap-0 overflow-hidden py-0">
          {selectedUsers.length > 0 && (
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
                <TableHead>Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Verification</TableHead>
                <TableHead className="text-right">Transactions</TableHead>
                <TableHead className="text-right">Total volume</TableHead>
                <TableHead className="w-24 text-right"><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.map((user: UserData) => (
                <TableRow key={user.id} data-state={selectedUsers.includes(user.id) ? "selected" : undefined}>
                  <TableCell>
                    <Checkbox
                      aria-label={`Select ${user.first_name} ${user.last_name}`}
                      checked={selectedUsers.includes(user.id)}
                      onCheckedChange={(checked) => handleSelectUser(user.id, checked === true)}
                    />
                  </TableCell>
                  <TableCell className="max-w-[18rem]">
                    <div className="truncate font-medium" title={`${user.first_name} ${user.last_name}`}>
                      {user.first_name} {user.last_name}
                    </div>
                    <div className="truncate text-xs text-muted-foreground" title={user.email}>{user.email}</div>
                  </TableCell>
                  <TableCell>{getStatusBadge(user.status)}</TableCell>
                  <TableCell>{getVerificationBadge(user)}</TableCell>
                  <TableCell className="text-right tabular-nums">{user.totalTransactions}</TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">{formatCurrencyFromDB(user.totalVolume, user.base_currency)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="outline" size="icon" aria-label={`View ${user.first_name} ${user.last_name}`} onClick={() => handleUserSelect(user)}>
                        <Eye aria-hidden />
                      </Button>
                      <DropdownMenu>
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
                      </DropdownMenu>
                    </div>
                  </TableCell>
                </TableRow>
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
            </div>
          )}
        </Card>
      </div>

      {/* User details (one dialog for the whole table) */}
      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>
              {selectedUser?.first_name} {selectedUser?.last_name}
            </DialogTitle>
            <DialogDescription>{selectedUser?.email}</DialogDescription>
          </DialogHeader>
          {selectedUser && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div className="space-y-5">
                  <section className="space-y-2">
                    <h3 className="text-sm font-medium text-muted-foreground">Personal information</h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-muted-foreground" aria-hidden />
                        <span>{selectedUser.first_name} {selectedUser.last_name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Mail className="h-4 w-4 text-muted-foreground" aria-hidden />
                        <span className="min-w-0 break-all">{selectedUser.email}</span>
                      </div>
                      {selectedUser.phone && (
                        <div className="flex items-center gap-2">
                          <Phone className="h-4 w-4 text-muted-foreground" aria-hidden />
                          <span>{selectedUser.phone}</span>
                        </div>
                      )}
                    </div>
                  </section>
                  <section className="space-y-2">
                    <h3 className="text-sm font-medium text-muted-foreground">Account status</h3>
                    <dl className="space-y-2">
                      <Row k="Status">{getStatusBadge(selectedUser.status)}</Row>
                      <Row k="Verification">{getVerificationBadge(selectedUser)}</Row>
                    </dl>
                  </section>
                </div>
                <div className="space-y-5">
                  <section className="space-y-2">
                    <h3 className="text-sm font-medium text-muted-foreground">Account details</h3>
                    <dl className="space-y-2">
                      <Row k="Registered">{formatDate(selectedUser.created_at)}</Row>
                      {selectedUser.last_login && <Row k="Last login">{formatTimestamp(selectedUser.last_login)}</Row>}
                      <Row k="Base currency"><span className="font-medium">{selectedUser.base_currency}</span></Row>
                    </dl>
                  </section>
                  <section className="space-y-2">
                    <h3 className="text-sm font-medium text-muted-foreground">Transaction summary</h3>
                    <dl className="space-y-2">
                      <Row k="Transactions"><span className="font-medium tabular-nums">{selectedUser.totalTransactions}</span></Row>
                      <Row k="Total volume"><span className="font-medium tabular-nums">{formatCurrencyFromDB(selectedUser.totalVolume, selectedUser.base_currency)}</span></Row>
                    </dl>
                  </section>
                </div>
              </div>

              <section className="space-y-2">
                <h3 className="text-sm font-medium text-muted-foreground">Recent transactions</h3>
                <div className="max-h-64 overflow-y-auto rounded-md border">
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
          {actionError && <p role="alert" className="text-sm text-destructive-text">{actionError}</p>}
          {selectedUser && (
            <DialogFooter>
              <Button
                variant="outline"
                className="text-destructive-text hover:text-destructive-text"
                onClick={() => handleStatusUpdate(selectedUser.id, "suspended")}
                disabled={selectedUser.status === "suspended"}
              >
                Suspend account
              </Button>
              <Button
                variant="outline"
                onClick={() => handleStatusUpdate(selectedUser.id, "active")}
                disabled={selectedUser.status === "active"}
              >
                Activate account
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </OfficeDashboardLayout>
  )
}
