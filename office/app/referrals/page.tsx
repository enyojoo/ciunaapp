"use client"

import { useState, useEffect, useMemo, Fragment } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Search, Eye, User, Mail, ChevronDown, ChevronRight, Gift, X } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { formatCurrency } from "@/utils/currency"
import { useOfficeData } from "@/hooks/use-office-data"
import { OfficeUsersSkeleton } from "@/components/office-users-skeleton"

const REFERRAL_PAYOUT_PREFIX = "REFERRAL_PAYOUT:"

const REFERRAL_REWARD_TYPE_LABEL: Record<string, string> = {
  threshold_unlock: "Threshold",
  percent_of_send: "Percent",
  tier_percent_of_send: "Tier",
}

interface ReferrerRow {
  id: string
  email: string
  first_name: string
  last_name: string
  referral_slug: string | null
  base_currency: string
  refereeCount: number
  totalEarnedPolicy: number
  policyCurrency: string
}

interface RefereeDetail {
  id: string
  first_name: string
  last_name: string
  email: string
  base_currency: string
  completedSendCount: number
  earnedPolicy: number
  sends: {
    transaction_id: string
    created_at: string
    send_amount: number
    send_currency: string
  }[]
  rewards: {
    id: string
    reward_type: string
    amount_policy_currency: number
    policy_currency: string
    source_transaction_id: string | null
    created_at: string
  }[]
}

export default function OfficeReferralsPage() {
  const { data, loading } = useOfficeData()
  const [searchTerm, setSearchTerm] = useState("")
  const [rewardTotals, setRewardTotals] = useState<Map<string, { policy: number; currency: string }>>(new Map())
  const [selectedReferrer, setSelectedReferrer] = useState<ReferrerRow | null>(null)
  const [refereeDetails, setRefereeDetails] = useState<RefereeDetail[]>([])
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [expandedRefereeId, setExpandedRefereeId] = useState<string | null>(null)
  const [policyCurrency, setPolicyCurrency] = useState("USD")
  const [referrerDialogOpen, setReferrerDialogOpen] = useState(false)

  useEffect(() => {
    const loadRewards = async () => {
      const { data: rows } = await supabase.from("referral_rewards").select("referrer_user_id, amount_policy_currency, policy_currency")
      const map = new Map<string, { policy: number; currency: string }>()
      for (const r of rows || []) {
        const id = r.referrer_user_id as string
        const prev = map.get(id) || { policy: 0, currency: (r.policy_currency as string) || "USD" }
        prev.policy += Number(r.amount_policy_currency || 0)
        map.set(id, prev)
      }
      setRewardTotals(map)
    }
    loadRewards()
  }, [])

  useEffect(() => {
    const loadProgram = async () => {
      const { data: setting } = await supabase.from("system_settings").select("value").eq("key", "referral_program").maybeSingle()
      if (!setting?.value) return
      let raw: unknown = setting.value
      if (typeof raw === "string") {
        try {
          raw = JSON.parse(raw)
        } catch {
          return
        }
      }
      if (raw && typeof raw === "object") {
        const o = raw as Record<string, unknown>
        if (typeof o.policy_currency === "string") {
          setPolicyCurrency(o.policy_currency)
        }
      }
    }
    loadProgram()
  }, [])

  const referrers = useMemo((): ReferrerRow[] => {
    const users = data?.users || []
    const referredBy = new Set<string>()
    for (const u of users) {
      if (u.referred_by_user_id) referredBy.add(u.referred_by_user_id as string)
    }
    return users
      .filter((u: { id: string }) => referredBy.has(u.id))
      .map((u: Record<string, unknown>) => {
        const refereeCount = users.filter((c: { referred_by_user_id?: string }) => c.referred_by_user_id === u.id).length
        const rt = rewardTotals.get(u.id as string)
        return {
          id: u.id as string,
          email: u.email as string,
          first_name: (u.first_name as string) || "",
          last_name: (u.last_name as string) || "",
          referral_slug: (u.referral_slug as string | null) ?? null,
          base_currency: (u.base_currency as string) || "USD",
          refereeCount,
          totalEarnedPolicy: rt?.policy ?? 0,
          policyCurrency: rt?.currency || policyCurrency,
        }
      })
  }, [data?.users, rewardTotals, policyCurrency])

  const filtered = referrers.filter((r) => {
    const q = searchTerm.toLowerCase()
    if (!q) return true
    const name = `${r.first_name} ${r.last_name}`.toLowerCase()
    return name.includes(q) || r.email.toLowerCase().includes(q) || (r.referral_slug || "").toLowerCase().includes(q)
  })

  const formatTs = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleString("en-US", { month: "short", day: "2-digit", year: "numeric", hour: "numeric", minute: "2-digit" })
  }

  const loadReferrerDetail = async (row: ReferrerRow) => {
    setSelectedReferrer(row)
    setLoadingDetail(true)
    setRefereeDetails([])
    setExpandedRefereeId(null)
    try {
      const { data: referees } = await supabase
        .from("users")
        .select("id, first_name, last_name, email, base_currency, created_at")
        .eq("referred_by_user_id", row.id)
        .order("created_at", { ascending: false })

      const { data: rewards } = await supabase
        .from("referral_rewards")
        .select("id, referee_user_id, reward_type, amount_policy_currency, policy_currency, source_transaction_id, created_at")
        .eq("referrer_user_id", row.id)
        .order("created_at", { ascending: false })

      const details: RefereeDetail[] = []
      for (const ref of referees || []) {
        const { data: txs } = await supabase
          .from("transactions")
          .select("transaction_id, created_at, send_amount, send_currency, reference, status")
          .eq("user_id", ref.id)
          .eq("status", "completed")
          .order("created_at", { ascending: false })

        const sends = (txs || []).filter((t) => !(t.reference as string | undefined)?.startsWith(REFERRAL_PAYOUT_PREFIX))
        const refRewards = (rewards || [])
          .filter((r) => r.referee_user_id === ref.id)
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        const earnedPolicy = refRewards.reduce((s, r) => s + Number(r.amount_policy_currency || 0), 0)

        details.push({
          id: ref.id,
          first_name: ref.first_name || "",
          last_name: ref.last_name || "",
          email: ref.email || "",
          base_currency: ref.base_currency || "USD",
          completedSendCount: sends.length,
          earnedPolicy,
          sends: sends.map((t) => ({
            transaction_id: t.transaction_id,
            created_at: t.created_at,
            send_amount: Number(t.send_amount),
            send_currency: t.send_currency,
          })),
          rewards: refRewards.map((r) => ({
            id: r.id,
            reward_type: r.reward_type,
            amount_policy_currency: Number(r.amount_policy_currency),
            policy_currency: r.policy_currency,
            source_transaction_id: r.source_transaction_id,
            created_at: r.created_at,
          })),
        })
      }
      setRefereeDetails(details)
    } catch (e) {
      console.error(e)
      setRefereeDetails([])
    } finally {
      setLoadingDetail(false)
    }
  }

  // Match `/transactions`: only block the page when admin data is missing — not when `users` is legitimately empty.
  if (loading && !data) {
    return (
      <OfficeDashboardLayout>
        <OfficeUsersSkeleton />
      </OfficeDashboardLayout>
    )
  }

  if (!data) {
    return (
      <OfficeDashboardLayout>
        <div className="space-y-6"><PageHeader title="Referrals" /><div className="rounded-lg border bg-card"><EmptyState icon={Gift} title="No data available" hint="Referral data could not be loaded. Refresh the page to try again." /></div></div>
      </OfficeDashboardLayout>
    )
  }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader title="Referrals" description="Users who have invited at least one account, with the rewards they earned." />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input type="search" placeholder="Search by name, email or slug" aria-label="Search referrers" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="h-10 pl-9" />
          </div>
          {searchTerm && (
            <Button variant="ghost" className="h-10" onClick={() => setSearchTerm("")}><X className="mr-1 h-4 w-4" aria-hidden />Clear</Button>
          )}
        </div>

        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-40">Referrer</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Link slug</TableHead>
                <TableHead className="text-right">Referees</TableHead>
                <TableHead className="text-right whitespace-nowrap">Total rewards ({policyCurrency})</TableHead>
                <TableHead className="w-24 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6} className="p-0">
                    <EmptyState
                      icon={Gift}
                      title={searchTerm ? "No referrers match your search" : "No referrers yet"}
                      hint={searchTerm ? "Try a different name, email or slug." : "Users who have invited at least one account appear here."}
                    />
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">
                      {r.first_name} {r.last_name}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{r.email}</TableCell>
                    <TableCell>
                      {r.referral_slug ? (
                        <code className="rounded bg-refer-surface px-2 py-1 text-xs text-foreground">{r.referral_slug}</code>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{r.refereeCount}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatCurrency(r.totalEarnedPolicy, r.policyCurrency)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="icon"
                        className="size-10"
                        aria-label={`View referees of ${r.first_name} ${r.last_name}`.trim()}
                        onClick={() => {
                          loadReferrerDetail(r)
                          setReferrerDialogOpen(true)
                        }}
                      >
                        <Eye className="h-4 w-4" aria-hidden />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          {filtered.length > 0 && (
            <p className="border-t px-4 py-3 text-sm text-muted-foreground tabular-nums">{filtered.length} {filtered.length === 1 ? "referrer" : "referrers"}</p>
          )}
        </Card>

        <Dialog open={referrerDialogOpen} onOpenChange={setReferrerDialogOpen}>
          <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                Referrer: {selectedReferrer?.first_name} {selectedReferrer?.last_name}
              </DialogTitle>
            </DialogHeader>
            {selectedReferrer && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <h3 className="text-sm font-medium text-muted-foreground">Contact</h3>
                    <div className="flex items-center gap-2 text-sm">
                      <User className="h-4 w-4 text-muted-foreground" />
                      {selectedReferrer.first_name} {selectedReferrer.last_name}
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      {selectedReferrer.email}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-sm font-medium text-muted-foreground">Referral link</h3>
                    <p className="text-sm">
                      Slug:{" "}
                      {selectedReferrer.referral_slug ? (
                        <code className="rounded bg-refer-surface px-2 py-0.5 text-xs text-foreground">{selectedReferrer.referral_slug}</code>
                      ) : (
                        "-"
                      )}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Total credited (policy): {formatCurrency(selectedReferrer.totalEarnedPolicy, selectedReferrer.policyCurrency)}
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-medium text-muted-foreground">Invited users and activity</h3>
                  <p className="text-xs text-muted-foreground mb-2">
                    Per referee: completed sends (excluding referral withdrawals) and rewards earned by the referrer from that referee&apos;s send
                    volume.
                  </p>
                  {loadingDetail ? (
                    <div className="space-y-2 py-2" aria-busy="true" aria-label="Loading referees"><Skeleton className="h-9 w-full" /><Skeleton className="h-9 w-full" /><Skeleton className="h-9 w-full" /></div>
                  ) : refereeDetails.length === 0 ? (
                    <EmptyState icon={User} title="No invited users yet" />
                  ) : (
                    <div className="overflow-hidden rounded-lg border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-8" />
                            <TableHead>Name</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead className="text-right">Completed sends</TableHead>
                            <TableHead className="text-right">Rewards ({policyCurrency})</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {refereeDetails.map((ref) => (
                            <Fragment key={ref.id}>
                              <TableRow
                                className="cursor-pointer"
                                tabIndex={0}
                                aria-expanded={expandedRefereeId === ref.id}
                                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setExpandedRefereeId((id) => (id === ref.id ? null : ref.id)) } }}
                                onClick={() => setExpandedRefereeId((id) => (id === ref.id ? null : ref.id))}
                              >
                                <TableCell>
                                  {expandedRefereeId === ref.id ? (
                                    <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
                                  ) : (
                                    <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
                                  )}
                                </TableCell>
                                <TableCell className="font-medium">
                                  {ref.first_name} {ref.last_name}
                                </TableCell>
                                <TableCell className="text-sm text-muted-foreground">{ref.email}</TableCell>
                                <TableCell className="text-right tabular-nums">{ref.completedSendCount}</TableCell>
                                <TableCell className="text-right tabular-nums">{formatCurrency(ref.earnedPolicy, policyCurrency)}</TableCell>
                              </TableRow>
                              {expandedRefereeId === ref.id && (
                                <TableRow>
                                  <TableCell colSpan={5} className="bg-neutral-surface p-4">
                                    <div className="grid md:grid-cols-2 gap-4">
                                      <div>
                                        <p className="text-xs font-medium text-muted-foreground mb-2">Their completed sends</p>
                                        {ref.sends.length === 0 ? (
                                          <p className="text-xs text-muted-foreground">No completed sends yet.</p>
                                        ) : (
                                          <Table>
                                            <TableHeader>
                                              <TableRow>
                                                <TableHead className="text-xs">Txn ID</TableHead>
                                                <TableHead className="text-xs">Date</TableHead>
                                                <TableHead className="text-right text-xs tabular-nums">Send</TableHead>
                                              </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                              {ref.sends.map((s) => (
                                                <TableRow key={s.transaction_id}>
                                                  <TableCell className="font-mono text-xs">{s.transaction_id}</TableCell>
                                                  <TableCell className="text-xs">{formatTs(s.created_at)}</TableCell>
                                                  <TableCell className="text-right text-xs tabular-nums">
                                                    {formatCurrency(s.send_amount, s.send_currency)}
                                                  </TableCell>
                                                </TableRow>
                                              ))}
                                            </TableBody>
                                          </Table>
                                        )}
                                      </div>
                                      <div>
                                        <p className="text-xs font-medium text-muted-foreground mb-2">Rewards to referrer from this user</p>
                                        {ref.rewards.length === 0 ? (
                                          <p className="text-xs text-muted-foreground">No rewards yet.</p>
                                        ) : (
                                          <Table>
                                            <TableHeader>
                                              <TableRow>
                                                <TableHead className="text-xs">Type</TableHead>
                                                <TableHead className="text-xs">From txn</TableHead>
                                                <TableHead className="text-right text-xs tabular-nums">Amount</TableHead>
                                              </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                              {ref.rewards.map((rw) => (
                                                <TableRow key={rw.id}>
                                                  <TableCell className="text-xs">
                                                    <Badge variant="secondary" className="text-xs">
                                                      {REFERRAL_REWARD_TYPE_LABEL[rw.reward_type] ?? rw.reward_type}
                                                    </Badge>
                                                  </TableCell>
                                                  <TableCell className="font-mono text-xs">{rw.source_transaction_id || "-"}</TableCell>
                                                  <TableCell className="text-right text-xs tabular-nums">
                                                    {formatCurrency(rw.amount_policy_currency, rw.policy_currency)}
                                                  </TableCell>
                                                </TableRow>
                                              ))}
                                            </TableBody>
                                          </Table>
                                        )}
                                      </div>
                                    </div>
                                  </TableCell>
                                </TableRow>
                              )}
                            </Fragment>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </OfficeDashboardLayout>
  )
}
