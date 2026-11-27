"use client"

import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Users, CreditCard, TrendingUp, AlertCircle, Activity, Clock, CheckCircle, XCircle, BarChart3 } from "lucide-react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { NeedsAction } from "@/components/dashboard/needs-action"
import { useOfficeData } from "@/hooks/use-office-data"
import { formatCurrency as formatMoney } from "@/utils/currency"

function OfficeDashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading the dashboard">
      <PageHeader title="Dashboard" description="What needs action first, then today's numbers and recent activity." />
      <Skeleton className="h-40 w-full rounded-xl" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="gap-3 py-5">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="size-4 rounded" />
            </CardHeader>
            <CardContent className="space-y-2">
              <Skeleton className="h-8 w-24" />
              <Skeleton className="h-3 w-20" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {[0, 1].map((k) => (
          <Card key={k}>
            <CardHeader className="space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-64 max-w-full" />
            </CardHeader>
            <CardContent className="space-y-3">
              {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

function StatCard({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card className="gap-2 py-5">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

export default function AdminDashboardPage() {
  const { data, loading, error } = useOfficeData()

  // Only show skeleton if we're truly loading and have no cached data
  if (loading && !data) {
    return (
      <OfficeDashboardLayout>
        <OfficeDashboardSkeleton />
      </OfficeDashboardLayout>
    )
  }

  if (error && !data) {
    return (
      <OfficeDashboardLayout>
        <div className="space-y-6">
          <PageHeader title="Dashboard" />
          <p className="flex flex-wrap items-center gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => window.location.reload()}>Retry</Button>
          </p>
        </div>
      </OfficeDashboardLayout>
    )
  }

  const getActivityIcon = (type: string) => {
    switch (type) {
      case "transaction_completed":
        return <CheckCircle className="size-4 text-success-text" aria-hidden />
      case "transaction_failed":
        return <XCircle className="size-4 text-destructive-text" aria-hidden />
      case "transaction_cancelled":
        return <XCircle className="size-4 text-muted-foreground" aria-hidden />
      case "transaction_processing":
        return <AlertCircle className="size-4 text-primary-text" aria-hidden />
      case "transaction_pending":
        return <Clock className="size-4 text-warning-text" aria-hidden />
      case "user_registered":
        return <Users className="size-4 text-primary-text" aria-hidden />
      default:
        return <Activity className="size-4 text-muted-foreground" aria-hidden />
    }
  }

  const formatCurrency = (amount: number, currency?: string) => {
    const baseCurrency = data?.baseCurrency || currency || "NGN"
    return formatMoney(amount, baseCurrency)
  }

  const activity: any[] = data?.recentActivity ?? []
  const lines: any[] = data?.serviceLinePopularity ?? []

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader title="Dashboard" description="What needs action first, then today's numbers and recent activity." />

        <NeedsAction />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total transactions" icon={<CreditCard className="size-4 text-primary" aria-hidden />}>
            <div className="text-2xl font-semibold tabular-nums text-foreground">{(data?.stats?.totalTransactions ?? 0).toLocaleString()}</div>
          </StatCard>

          <StatCard title="Total volume" icon={<TrendingUp className="size-4 text-primary" aria-hidden />}>
            <div className="text-2xl font-semibold tabular-nums text-foreground">{formatCurrency(data?.stats?.totalVolume || 0, data?.baseCurrency)}</div>
            <p className="mt-1 text-xs text-muted-foreground">From all currencies.</p>
          </StatCard>

          <StatCard title="Total users" icon={<Users className="size-4 text-primary" aria-hidden />}>
            <div className="text-2xl font-semibold tabular-nums text-foreground">{(data?.stats?.totalUsers ?? 0).toLocaleString()}</div>
          </StatCard>

          <StatCard title="Transactions pending" icon={<AlertCircle className="size-4 text-warning-text" aria-hidden />}>
            <div className="text-2xl font-semibold tabular-nums text-foreground">{(data?.stats?.pendingTransactions ?? 0).toLocaleString()}</div>
            <p className="mt-1 text-xs text-warning-text">Awaiting processing</p>
          </StatCard>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Recent activity</CardTitle>
              <CardDescription>Latest platform activities and events.</CardDescription>
            </CardHeader>
            <CardContent className="max-h-80 overflow-y-auto">
              {activity.length === 0 ? (
                <EmptyState icon={Activity} title="No activity yet" hint="Transfers and sign-ups appear here as they happen." className="py-8" />
              ) : (
                <ul className="space-y-2">
                  {activity.map((a: any) => (
                    <li key={a.id} className="flex items-start gap-3 rounded-lg bg-paper p-3">
                      <div className="mt-0.5 shrink-0">{getActivityIcon(a.type)}</div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-x-3">
                          <p className="min-w-0 break-words text-sm font-medium text-foreground">{a.message}</p>
                          <span className="shrink-0 text-xs text-muted-foreground">{a.time}</span>
                        </div>
                        {a.user && (
                          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3">
                            <p className="min-w-0 truncate text-xs text-muted-foreground" title={a.user}>User: {a.user}</p>
                            {a.amount && <span className="text-xs font-medium tabular-nums text-foreground">{a.amount}</span>}
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Service line popularity</CardTitle>
              <CardDescription>Share of completed volume by service line.</CardDescription>
            </CardHeader>
            <CardContent className="max-h-80 overflow-y-auto">
              {lines.length === 0 ? (
                <EmptyState icon={BarChart3} title="No completed volume yet" hint="Service lines show here once transfers complete." className="py-8" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Service</TableHead>
                      <TableHead className="text-right">Volume</TableHead>
                      <TableHead>Share</TableHead>
                      <TableHead className="text-right">Transactions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lines.map((item: any, index: number) => (
                      <TableRow key={index}>
                        <TableCell className="font-medium">{item.service}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMoney(item.volumeAmount ?? 0, data?.baseCurrency || "NGN")}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-16 rounded-full bg-neutral-surface" aria-hidden>
                              <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, item.volume ?? 0))}%` }} />
                            </div>
                            <span className="text-sm tabular-nums">{Number(item.volume ?? 0).toFixed(1)}%</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{item.transactions}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </OfficeDashboardLayout>
  )
}
