"use client"

import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Users, CreditCard, TrendingUp, AlertCircle, Activity, Clock, CheckCircle, XCircle } from "lucide-react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { NeedsAction } from "@/components/dashboard/needs-action"
import { useOfficeData } from "@/hooks/use-office-data"
import { formatCurrency as formatMoney } from "@/utils/currency"

function OfficeDashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Skeleton className="h-8 w-64 mb-2" />
          <Skeleton className="h-5 w-96" />
        </div>
      </div>

      {/* Stats Cards Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-4 rounded" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-24 mb-2" />
              <Skeleton className="h-3 w-20" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Content Cards Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-40 mb-2" />
            <Skeleton className="h-4 w-64" />
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-start space-x-3 p-3 bg-paper rounded-lg">
                  <Skeleton className="h-4 w-4 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-3 w-3/4" />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-48 mb-2" />
            <Skeleton className="h-4 w-56" />
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center justify-between">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-4 w-12" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default function AdminDashboardPage() {
  const { data, loading } = useOfficeData()

  // Only show skeleton if we're truly loading and have no cached data
  if (loading && !data) {
    return (
      <OfficeDashboardLayout>
        <OfficeDashboardSkeleton />
      </OfficeDashboardLayout>
    )
  }

  const getActivityIcon = (type: string) => {
    switch (type) {
      case "transaction_completed":
        return <CheckCircle className="h-4 w-4 text-success-text" />
      case "transaction_failed":
        return <XCircle className="h-4 w-4 text-destructive-text" />
      case "transaction_cancelled":
        return <XCircle className="h-4 w-4 text-muted-foreground" />
      case "transaction_processing":
        return <AlertCircle className="h-4 w-4 text-primary-text" />
      case "transaction_pending":
        return <Clock className="h-4 w-4 text-warning-text" />
      case "user_registered":
        return <Users className="h-4 w-4 text-primary-text" />
      default:
        return <Activity className="h-4 w-4 text-muted-foreground" />
    }
  }

  const formatCurrency = (amount: number, currency?: string) => {
    const baseCurrency = data?.baseCurrency || currency || "NGN"
    return formatMoney(amount, baseCurrency)
  }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Dashboard Overview</h1>
          </div>
        </div>

        <NeedsAction />

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Transactions</CardTitle>
              <CreditCard className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {data?.stats.totalTransactions.toLocaleString() || 0}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Volume</CardTitle>
              <TrendingUp className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {formatCurrency(data?.stats.totalVolume || 0, data?.baseCurrency)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">From all currencies.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Users</CardTitle>
              <Users className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{data?.stats.totalUsers || 0}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Transactions Pending</CardTitle>
              <AlertCircle className="h-4 w-4 text-warning-text" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{data?.stats.pendingTransactions || 0}</div>
              <p className="text-xs text-warning-text">Awaiting processing</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Activity Feed */}
          <Card className="lg:col-span-1">
            <CardHeader>
              <div>
                <CardTitle>Recent Activity</CardTitle>
                <CardDescription>Latest platform activities and events</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="max-h-80 overflow-y-auto">
              <div className="space-y-4">
                {data?.recentActivity?.map((activity: any) => (
                  <div key={activity.id} className="flex items-start space-x-3 p-3 bg-paper rounded-lg">
                    <div className="flex-shrink-0 mt-0.5">{getActivityIcon(activity.type)}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-foreground">{activity.message}</p>
                        <span className="text-xs text-muted-foreground">{activity.time}</span>
                      </div>
                      {activity.user && (
                        <div className="flex items-center justify-between mt-1">
                          <p className="text-xs text-muted-foreground">User: {activity.user}</p>
                          {activity.amount && (
                            <span className="text-xs font-medium text-foreground">{activity.amount}</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )) || []}
              </div>
            </CardContent>
          </Card>

          {/* Service line popularity */}
          <Card>
            <CardHeader>
              <CardTitle>Service line popularity</CardTitle>
              <CardDescription>Share of completed volume by service line</CardDescription>
            </CardHeader>
            <CardContent className="max-h-80 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Services</TableHead>
                    <TableHead className="text-right">Volume</TableHead>
                    <TableHead>Volume %</TableHead>
                    <TableHead>Transactions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.serviceLinePopularity ?? []).map((item: any, index: number) => (
                    <TableRow key={index}>
                      <TableCell className="font-medium">{item.service}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(item.volumeAmount ?? 0, data?.baseCurrency || "NGN")}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="w-16 bg-neutral-surface rounded-full h-2">
                            <div className="bg-primary h-2 rounded-full" style={{ width: `${item.volume}%` }} />
                          </div>
                          <span className="text-sm">{item.volume.toFixed(1)}%</span>
                        </div>
                      </TableCell>
                      <TableCell>{item.transactions}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>
    </OfficeDashboardLayout>
  )
}
