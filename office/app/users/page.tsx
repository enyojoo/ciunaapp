"use client"

import { useState, useEffect } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Search,
  Download,
  Filter,
  Eye,
  MoreHorizontal,
  Calendar,
  CheckCircle,
  Clock,
  XCircle,
  AlertCircle,
  User,
  Mail,
  Phone,
  Ban,
  UserCheck,
  TrendingUp,
} from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { supabase } from "@/lib/supabase"
import { roundMoney } from "@/utils/currency"
import { useOfficeData } from "@/hooks/use-office-data"
import { officeFetch } from "@/lib/api-client"
import { officeDataStore, calculateUserVolume } from "@/lib/office-data-store"
import { OfficeUsersSkeleton } from "@/components/office-users-skeleton"
import { kycService, KYCSubmission } from "@/lib/kyc-service"
import { getIdTypeLabel } from "@/lib/country-id-types"
import { Textarea } from "@/components/ui/textarea"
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
  const [saving, setSaving] = useState(false)
  const [kycSubmissions, setKycSubmissions] = useState<KYCSubmission[]>([])
  const [loadingKyc, setLoadingKyc] = useState(false)
  const [selectedKycSubmission, setSelectedKycSubmission] = useState<KYCSubmission | null>(null)
  const [kycReviewDialogOpen, setKycReviewDialogOpen] = useState(false)
  const [kycReviewSubDialogOpen, setKycReviewSubDialogOpen] = useState(false)
  const [reviewStatus, setReviewStatus] = useState<"approved" | "rejected">("approved")
  const [rejectionReason, setRejectionReason] = useState("")
  const [updatingKyc, setUpdatingKyc] = useState(false)
  const [userKycMap, setUserKycMap] = useState<Map<string, KYCSubmission[]>>(new Map())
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
    }
  }

  // Fetch KYC submissions for all users (must be before conditional return to follow Rules of Hooks)
  useEffect(() => {
    const fetchAllKyc = async () => {
      if (!data?.users) return
      
      // KYC data is now in users table, no need to fetch from kyc_submissions
      // Set empty map since we're using user data directly
      setUserKycMap(new Map())
    }
    
    fetchAllKyc()
  }, [data?.users])

  // Match `/transactions` and `/referrals`: block only until admin shell exists — empty `users` is valid after load.
  if (loading && !data) {
    return (
      <OfficeDashboardLayout>
        <OfficeUsersSkeleton />
      </OfficeDashboardLayout>
    )
  }

  // Ensure we have data structure even if empty
  if (!data) {
    return (
      <OfficeDashboardLayout>
        <div className="p-6">
          <div className="text-center py-12">
            <p className="text-muted-foreground">No data available. Please refresh the page.</p>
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
      } else if (verificationFilter === "in_review") {
        matchesVerification = kycStatus === "under_review" || kycStatus === "in_review"
      }
    }

    return matchesSearch && matchesStatus && matchesVerification
  })

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      active: { color: "bg-success-surface text-success-text", icon: <CheckCircle className="h-3 w-3 mr-1" /> },
      suspended: { color: "bg-destructive-surface text-destructive-text", icon: <Ban className="h-3 w-3 mr-1" /> },
      inactive: { color: "bg-neutral-surface text-foreground", icon: <Clock className="h-3 w-3 mr-1" /> },
    }

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.inactive

    return (
      <Badge className={`${config.color} hover:${config.color} flex items-center`}>
        {config.icon}
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    )
  }


  const getVerificationBadge = (user: UserData & { kyc_status?: string }) => {
    const kycStatus = user.kyc_status || "not_started"
    const status = kycStatus === "approved" ? "verified" : kycStatus === "rejected" ? "rejected" : kycStatus === "under_review" ? "in_review" : "pending"
    
    const statusConfig = {
      verified: { color: "bg-success-surface text-success-text", text: "Verified" },
      pending: { color: "bg-warning-surface text-warning-text", text: "Pending" },
      rejected: { color: "bg-destructive-surface text-destructive-text", text: "Rejected" },
      in_review: { color: "bg-warning-surface text-warning-text", text: "In Review" },
    }

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending

    return (
      <Badge className={`${config.color} hover:${config.color}`}>
        {config.text}
      </Badge>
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
    try {
      await officeDataStore.updateUserStatus(userId, newStatus)
      if (selectedUser?.id === userId) {
        setSelectedUser((prev) => (prev ? { ...prev, status: newStatus } : null))
      }
    } catch (err) {
      console.error("Error updating user status:", err)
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
    }
  }

  const handleBulkStatusUpdate = async (newStatus: string) => {
    try {
      await Promise.all(selectedUsers.map((userId) => officeDataStore.updateUserStatus(userId, newStatus)))
      setSelectedUsers([])
    } catch (err) {
      console.error("Error bulk updating user status:", err)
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
    fetchUserTransactions(user.id)
  }

  const handleKycOpen = async (user: UserData) => {
    setSelectedUser(user)
    // KYC data is now in users table, no need to fetch from kyc_submissions
    setKycSubmissions([])
    setKycReviewDialogOpen(true)
  }

  const handleKycReview = async () => {
    if (!selectedKycSubmission || !user) return

    setUpdatingKyc(true)
    try {
      await kycService.updateStatus(
        selectedKycSubmission.id,
        reviewStatus,
        user.id,
        reviewStatus === "rejected" ? rejectionReason : undefined
      )
      
      // Reload KYC submissions
      if (selectedUser) {
        const submissions = await kycService.getByUserId(selectedUser.id)
        setKycSubmissions(submissions)
      }
      
      setKycReviewSubDialogOpen(false)
      setSelectedKycSubmission(null)
      setRejectionReason("")
    } catch (error) {
      console.error("Error updating KYC submission:", error)
      alert("Failed to update KYC submission")
    } finally {
      setUpdatingKyc(false)
    }
  }

  const getKycStatusColor = (status: string) => {
    switch (status) {
      case "approved":
        return "bg-success-surface text-success-text"
      case "in_review":
        return "bg-warning-surface text-warning-text"
      case "rejected":
        return "bg-destructive-surface text-destructive-text"
      default:
        return "bg-neutral-surface text-foreground"
    }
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

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">User Management</h1>
          </div>
          <div className="flex gap-2">
            <Button onClick={handleExport} variant="outline">
              <Download className="h-4 w-4 mr-2" />
              Export Users
            </Button>
          </div>
        </div>

        {/* Registration Analytics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Users</CardTitle>
              <User className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{registrationStats.totalUsers}</div>
              <p className="text-xs text-success-text">+{registrationStats.newThisWeek} this week</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Active Users</CardTitle>
              <CheckCircle className="h-4 w-4 text-success-text" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{registrationStats.activeUsers}</div>
              <p className="text-xs text-muted-foreground">
                {registrationStats.totalUsers > 0
                  ? Math.round((registrationStats.activeUsers / registrationStats.totalUsers) * 100)
                  : 0}
                % of total
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Verified Users</CardTitle>
              <UserCheck className="h-4 w-4 text-primary-text" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{registrationStats.verifiedUsers}</div>
              <p className="text-xs text-muted-foreground">
                {registrationStats.totalUsers > 0
                  ? Math.round((registrationStats.verifiedUsers / registrationStats.totalUsers) * 100)
                  : 0}
                % verified
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">New This Week</CardTitle>
              <TrendingUp className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{registrationStats.newThisWeek}</div>
              <p className="text-xs text-success-text">Growing steadily</p>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Filter className="h-5 w-5" />
              Filters
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                <Input
                  placeholder="Search users..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>

              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>

              <Select value={verificationFilter} onValueChange={setVerificationFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Verification" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Verification</SelectItem>
                  <SelectItem value="verified">Verified</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                  <SelectItem value="unverified">Unverified</SelectItem>
                </SelectContent>
              </Select>

              <Button variant="outline" className="w-full bg-transparent">
                <Calendar className="h-4 w-4 mr-2" />
                Date Range
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Bulk Actions */}
        {selectedUsers.length > 0 && (
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{selectedUsers.length} user(s) selected</span>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleBulkStatusUpdate("active")}>
                    Activate
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleBulkStatusUpdate("suspended")}>
                    Suspend
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Users Table */}
        <Card>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <Checkbox
                      checked={selectedUsers.length === filteredUsers.length && filteredUsers.length > 0}
                      onCheckedChange={handleSelectAll}
                    />
                  </TableHead>
                  <TableHead className="text-left">Name</TableHead>
                  <TableHead className="w-[120px] text-center">Status</TableHead>
                  <TableHead className="w-[140px] text-center">Verification</TableHead>
                  <TableHead className="w-[120px] text-center">Transactions</TableHead>
                  <TableHead className="w-[150px] text-center">Total Volume</TableHead>
                  <TableHead className="w-[120px] text-center">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {usersWithStats.map((user: UserData) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <Checkbox
                        checked={selectedUsers.includes(user.id)}
                        onCheckedChange={(checked) => handleSelectUser(user.id, checked as boolean)}
                      />
                    </TableCell>
                    <TableCell className="text-left">
                      <div className="font-medium">
                        {user.first_name} {user.last_name}
                      </div>
                    </TableCell>
                    <TableCell className="w-[120px] text-center">{getStatusBadge(user.status)}</TableCell>
                    <TableCell className="w-[140px] text-center">{getVerificationBadge(user)}</TableCell>
                    <TableCell className="w-[120px] text-center font-medium">{user.totalTransactions}</TableCell>
                    <TableCell className="w-[150px] text-center font-medium">{formatCurrencyFromDB(user.totalVolume, user.base_currency)}</TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-2">
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button variant="outline" size="sm" onClick={() => handleUserSelect(user)}>
                              <Eye className="h-4 w-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-4xl">
                            <DialogHeader>
                              <DialogTitle>
                                User Details - {selectedUser?.first_name} {selectedUser?.last_name}
                              </DialogTitle>
                            </DialogHeader>
                            {selectedUser && (
                              <div className="space-y-6">
                                {/* User Information */}
                                <div className="grid grid-cols-2 gap-6">
                                  <div className="space-y-4">
                                    <div>
                                      <label className="text-sm font-medium text-muted-foreground">Personal Information</label>
                                      <div className="mt-2 space-y-2">
                                        <div className="flex items-center gap-2">
                                          <User className="h-4 w-4 text-muted-foreground" />
                                          <span>
                                            {selectedUser.first_name} {selectedUser.last_name}
                                          </span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                          <Mail className="h-4 w-4 text-muted-foreground" />
                                          <span>{selectedUser.email}</span>
                                        </div>
                                        {selectedUser.phone && (
                                          <div className="flex items-center gap-2">
                                            <Phone className="h-4 w-4 text-muted-foreground" />
                                            <span>{selectedUser.phone}</span>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                    <div>
                                      <label className="text-sm font-medium text-muted-foreground">Account Status</label>
                                      <div className="mt-2 space-y-2">
                                        <div className="flex items-center justify-between">
                                          <span className="text-sm">Status:</span>
                                          {getStatusBadge(selectedUser.status)}
                                        </div>
                                        <div className="flex items-center justify-between">
                                          <span className="text-sm">Verification:</span>
                                          {getVerificationBadge(selectedUser)}
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                  <div className="space-y-4">
                                    <div>
                                      <label className="text-sm font-medium text-muted-foreground">Account Details</label>
                                      <div className="mt-2 space-y-2">
                                        <div className="flex justify-between">
                                          <span className="text-sm text-muted-foreground">Registration:</span>
                                          <span className="text-sm">
                                            {formatDate(selectedUser.created_at)}
                                          </span>
                                        </div>
                                        {selectedUser.last_login && (
                                          <div className="flex justify-between">
                                            <span className="text-sm text-muted-foreground">Last Login:</span>
                                            <span className="text-sm">
                                              {formatTimestamp(selectedUser.last_login)}
                                            </span>
                                          </div>
                                        )}
                                        <div className="flex justify-between">
                                          <span className="text-sm text-muted-foreground">Base Currency:</span>
                                          <span className="text-sm font-medium">{selectedUser.base_currency}</span>
                                        </div>
                                      </div>
                                    </div>
                                    <div>
                                      <label className="text-sm font-medium text-muted-foreground">Transaction Summary</label>
                                      <div className="mt-2 space-y-2">
                                        <div className="flex justify-between">
                                          <span className="text-sm text-muted-foreground">Total Transactions:</span>
                                          <span className="font-medium">{selectedUser.totalTransactions}</span>
                                        </div>
                                        <div className="flex justify-between">
                                          <span className="text-sm text-muted-foreground">Total Volume:</span>
                                          <span className="font-medium">
                                            {formatCurrencyFromDB(selectedUser.totalVolume, selectedUser.base_currency)}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                {/* Transaction History */}
                                <div>
                                  <label className="text-sm font-medium text-muted-foreground">Recent Transactions</label>
                                  <div className="mt-2 max-h-64 overflow-y-auto">
                                    <Table>
                                      <TableHeader>
                                        <TableRow>
                                          <TableHead>Transaction ID</TableHead>
                                          <TableHead>Date</TableHead>
                                          <TableHead>Currency Pair</TableHead>
                                          <TableHead>Amount</TableHead>
                                          <TableHead>Status</TableHead>
                                        </TableRow>
                                      </TableHeader>
                                      <TableBody>
                                        {userTransactions.map((transaction) => (
                                          // Remove .slice(0, 5) to show all transactions
                                          <TableRow key={transaction.transaction_id}>
                                            <TableCell className="font-mono text-sm">
                                              {transaction.transaction_id}
                                            </TableCell>
                                            <TableCell>
                                              {formatTimestamp(transaction.created_at)}
                                            </TableCell>
                                            <TableCell>
                                              {transaction.send_currency} → {transaction.receive_currency}
                                            </TableCell>
                                            <TableCell>
                                              <div>
                                                <div className="font-medium">
                                                  {formatCurrencyFromDB(
                                                    totalPaidSendAmount(transaction),
                                                    transaction.send_currency,
                                                  )}
                                                </div>
                                                <div className="text-sm text-muted-foreground">
                                                  →{" "}
                                                  {(() => {
                                                    const { amount, currency } = receiveSideDisplayAmount(transaction)
                                                    return formatCurrencyFromDB(amount, currency)
                                                  })()}
                                                </div>
                                              </div>
                                            </TableCell>
                                            <TableCell>
                                              <Badge
                                                className={
                                                  transaction.status === "completed"
                                                    ? "bg-success-surface text-success-text"
                                                    : transaction.status === "processing"
                                                      ? "bg-warning-surface text-warning-text"
                                                      : "bg-neutral-surface text-foreground"
                                                }
                                              >
                                                {transaction.status}
                                              </Badge>
                                            </TableCell>
                                          </TableRow>
                                        ))}
                                        {userTransactions.length === 0 && (
                                          <TableRow>
                                            <TableCell colSpan={5} className="text-center py-4 text-muted-foreground">
                                              No transactions found
                                            </TableCell>
                                          </TableRow>
                                        )}
                                      </TableBody>
                                    </Table>
                                  </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="border-t pt-4">
                                  <label className="text-sm font-medium text-muted-foreground">Account Actions</label>
                                  <div className="flex gap-2 mt-2">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => handleStatusUpdate(selectedUser.id, "active")}
                                      disabled={selectedUser.status === "active"}
                                    >
                                      Activate Account
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => handleStatusUpdate(selectedUser.id, "suspended")}
                                      disabled={selectedUser.status === "suspended"}
                                      className="text-destructive-text hover:text-destructive-text"
                                    >
                                      Suspend Account
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </DialogContent>
                        </Dialog>

                        {/* KYC Dialog */}
                        <Dialog open={kycReviewDialogOpen} onOpenChange={setKycReviewDialogOpen}>
                          <DialogContent className="max-w-4xl">
                            <DialogHeader>
                              <DialogTitle>
                                KYC Verification - {selectedUser?.first_name} {selectedUser?.last_name}
                              </DialogTitle>
                            </DialogHeader>
                            {selectedUser && (
                              <div className="space-y-6">
                                {/* KYC Status */}
                                <div className="border-t pt-6">
                                  <h3 className="text-lg font-semibold mb-4">KYC Status</h3>
                                  {selectedUser.kyc_status ? (
                                    <div className="space-y-3">
                                      <div className="flex items-center gap-2">
                                        <span className="text-sm text-muted-foreground">Status:</span>
                                        {getVerificationBadge(selectedUser)}
                                      </div>
                                      {selectedUser.kyc_status === "rejected" && selectedUser.kyc_rejection_reasons && (
                                        <div className="bg-destructive-surface border border-destructive/30 rounded-lg p-3">
                                          <p className="text-sm font-medium text-destructive-text mb-1">Rejection Reasons:</p>
                                          <p className="text-sm text-destructive-text">
                                            {Array.isArray(selectedUser.kyc_rejection_reasons) 
                                              ? selectedUser.kyc_rejection_reasons.join(", ")
                                              : typeof selectedUser.kyc_rejection_reasons === "string"
                                              ? selectedUser.kyc_rejection_reasons
                                              : JSON.stringify(selectedUser.kyc_rejection_reasons)}
                                          </p>
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="bg-paper border border-border rounded-xl p-4 text-center">
                                      <p className="text-muted-foreground text-xs">KYC verification not started</p>
                                    </div>
                                  )}
                                </div>

                                {/* Identity Verification - Show only if KYC is approved */}
                                {selectedUser.kyc_status === "approved" && (
                                  <>
                                    {/* Identity Verification */}
                                    {selectedUser.first_name || selectedUser.date_of_birth ? (
                                      <div>
                                        <label className="text-sm font-medium text-muted-foreground">Identity Verification</label>
                                        <div className="mt-2 space-y-4">
                                          <div className="grid grid-cols-2 gap-6">
                                            <div className="space-y-4">
                                              <div>
                                                <div className="flex items-center justify-between mb-2">
                                                  <span className="text-sm text-muted-foreground">Status:</span>
                                                  <Badge className="bg-success-surface text-success-text">APPROVED</Badge>
                                                </div>
                                                {selectedUser.first_name && (
                                                  <div className="flex justify-between">
                                                    <span className="text-sm text-muted-foreground">First Name:</span>
                                                    <span className="text-sm">{selectedUser.first_name}</span>
                                                  </div>
                                                )}
                                                {selectedUser.middle_name && (
                                                  <div className="flex justify-between">
                                                    <span className="text-sm text-muted-foreground">Middle Name:</span>
                                                    <span className="text-sm">{selectedUser.middle_name}</span>
                                                  </div>
                                                )}
                                                {selectedUser.last_name && (
                                                  <div className="flex justify-between">
                                                    <span className="text-sm text-muted-foreground">Last Name:</span>
                                                    <span className="text-sm">{selectedUser.last_name}</span>
                                                  </div>
                                                )}
                                                {selectedUser.date_of_birth && (
                                                  <div className="flex justify-between">
                                                    <span className="text-sm text-muted-foreground">Date of Birth:</span>
                                                    <span className="text-sm">{new Date(selectedUser.date_of_birth).toLocaleDateString()}</span>
                                                  </div>
                                                )}
                                                {selectedUser.country_code && (
                                                  <div className="flex justify-between">
                                                    <span className="text-sm text-muted-foreground">Country:</span>
                                                    <span className="text-sm">{selectedUser.country_code.toUpperCase()}</span>
                                                  </div>
                                                )}
                                              </div>
                                            </div>
                                            <div className="space-y-4">
                                              {selectedUser.kyc_metadata && (
                                                <>
                                                  {selectedUser.kyc_metadata.ssn && (
                                                    <div className="flex justify-between">
                                                      <span className="text-sm text-muted-foreground">SSN:</span>
                                                      <span className="text-sm">***-**-{selectedUser.kyc_metadata.ssn.slice(-4)}</span>
                                                    </div>
                                                  )}
                                                  {selectedUser.kyc_metadata.passportNumber && (
                                                    <div className="flex justify-between">
                                                      <span className="text-sm text-muted-foreground">Passport:</span>
                                                      <span className="text-sm">{selectedUser.kyc_metadata.passportNumber}</span>
                                                    </div>
                                                  )}
                                                  {selectedUser.kyc_metadata.nationalIdNumber && (
                                                    <div className="flex justify-between">
                                                      <span className="text-sm text-muted-foreground">National ID:</span>
                                                      <span className="text-sm">{selectedUser.kyc_metadata.nationalIdNumber}</span>
                                                    </div>
                                                  )}
                                                </>
                                              )}
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="bg-paper border border-border rounded-xl p-4 text-center">
                                        <p className="text-muted-foreground text-xs">No identity verification data available</p>
                                      </div>
                                    )}

                                    {/* Address Verification */}
                                    {selectedUser.address ? (
                                      <div>
                                        <label className="text-sm font-medium text-muted-foreground">Address Verification</label>
                                        <div className="mt-2 space-y-4">
                                          <div className="grid grid-cols-2 gap-6">
                                            <div className="space-y-4">
                                              <div>
                                                <div className="flex items-center justify-between mb-2">
                                                  <span className="text-sm text-muted-foreground">Status:</span>
                                                  <Badge className="bg-success-surface text-success-text">APPROVED</Badge>
                                                </div>
                                                {selectedUser.country_code && (
                                                  <div className="flex justify-between">
                                                    <span className="text-sm text-muted-foreground">Country:</span>
                                                    <span className="text-sm">{selectedUser.country_code.toUpperCase()}</span>
                                                  </div>
                                                )}
                                              </div>
                                            </div>
                                            <div className="space-y-4">
                                              <div className="flex justify-between">
                                                <span className="text-sm text-muted-foreground">Address:</span>
                                                <span className="text-sm text-right">{selectedUser.address}</span>
                                              </div>
                                              {selectedUser.kyc_metadata?.address && (
                                                <div className="pt-2 border-t">
                                                  <p className="text-xs text-muted-foreground mb-1">Structured Address:</p>
                                                  <div className="text-xs text-foreground space-y-0.5">
                                                    <div>{selectedUser.kyc_metadata.address.line1}</div>
                                                    {selectedUser.kyc_metadata.address.line2 && (
                                                      <div>{selectedUser.kyc_metadata.address.line2}</div>
                                                    )}
                                                    <div>
                                                      {selectedUser.kyc_metadata.address.city}
                                                      {selectedUser.kyc_metadata.address.state && `, ${selectedUser.kyc_metadata.address.state}`}
                                                      {selectedUser.kyc_metadata.address.postal_code && ` ${selectedUser.kyc_metadata.address.postal_code}`}
                                                    </div>
                                                    <div>{selectedUser.kyc_metadata.address.country}</div>
                                                  </div>
                                                </div>
                                              )}
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="bg-paper border border-border rounded-xl p-4 text-center">
                                        <p className="text-muted-foreground text-xs">No address verification data available</p>
                                      </div>
                                    )}
                                  </>
                                )}
                              </div>
                            )}
                          </DialogContent>
                        </Dialog>

                        {/* KYC Review Sub-Dialog */}
                        <Dialog open={kycReviewSubDialogOpen} onOpenChange={setKycReviewSubDialogOpen}>
                          <DialogContent className="sm:max-w-md">
                            <DialogHeader>
                              <DialogTitle>Review KYC Submission</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-4 py-4">
                              <div className="space-y-2">
                                <Label>Decision</Label>
                                <div className="flex gap-2">
                                  <Button
                                    variant={reviewStatus === "approved" ? "default" : "outline"}
                                    onClick={() => setReviewStatus("approved")}
                                    className="flex-1"
                                  >
                                    <CheckCircle className="h-4 w-4 mr-2" />
                                    Approve
                                  </Button>
                                  <Button
                                    variant={reviewStatus === "rejected" ? "default" : "outline"}
                                    onClick={() => setReviewStatus("rejected")}
                                    className="flex-1 text-destructive-text hover:text-destructive-text"
                                  >
                                    <XCircle className="h-4 w-4 mr-2" />
                                    Reject
                                  </Button>
                                </div>
                              </div>
                              {reviewStatus === "rejected" && (
                                <div className="space-y-2">
                                  <Label htmlFor="rejection-reason">Rejection Reason</Label>
                                  <Textarea
                                    id="rejection-reason"
                                    placeholder="Enter reason for rejection..."
                                    value={rejectionReason}
                                    onChange={(e) => setRejectionReason(e.target.value)}
                                    rows={3}
                                  />
                                </div>
                              )}
                              <div className="flex justify-end gap-2 pt-4">
                                <Button
                                  variant="outline"
                                  onClick={() => {
                                    setKycReviewSubDialogOpen(false)
                                    setSelectedKycSubmission(null)
                                    setRejectionReason("")
                                  }}
                                  disabled={updatingKyc}
                                >
                                  Cancel
                                </Button>
                                <Button onClick={handleKycReview} disabled={updatingKyc || (reviewStatus === "rejected" && !rejectionReason.trim())}>
                                  {updatingKyc ? "Updating..." : "Submit Review"}
                                </Button>
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="sm">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleStatusUpdate(user.id, "active")}>
                              Activate Account
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleStatusUpdate(user.id, "suspended")}>
                              Suspend Account
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {filteredUsers.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">No users found matching your criteria.</div>
            )}
          </CardContent>
        </Card>
      </div>
    </OfficeDashboardLayout>
  )
}
