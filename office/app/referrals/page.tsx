"use client"

import { useState, useEffect, useMemo } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Badge } from "@/components/ui/badge"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import Link from "next/link"
import { usePermissions } from "@/lib/permissions"
import { StatTile } from "@/components/finance/finance-ui"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Search, User, Mail, ArrowLeft, ChevronRight, Gift, X } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { officeFetch } from "@/lib/api-client"
import { CheckHints, type ReferralFlag } from "@/components/referrals/check-hints"
import { formatCurrency } from "@/utils/currency"
import { useOfficeData } from "@/hooks/use-office-data"
import { OfficeUsersSkeleton } from "@/components/office-users-skeleton"
import { intlLocale, t, tn } from "@/lib/i18n"

const REFERRAL_PAYOUT_PREFIX = "REFERRAL_PAYOUT:"
const INVITES_PAGE = 50

const REFERRAL_REWARD_TYPE_LABEL: Record<string, string> = {
  threshold_unlock: "Threshold##reward",
  percent_of_send: "Percent##reward",
  tier_percent_of_send: "Tier##reward",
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
  const { can } = usePermissions()
  const [view, setView] = useState("referrals")
  const [shownInvites, setShownInvites] = useState(INVITES_PAGE)
  const [refereeRewards, setRefereeRewards] = useState<Map<string, { amount: number; currency: string }>>(new Map())
  /** Invited users with a completed send; null until known. */
  const [senders, setSenders] = useState<Set<string> | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [rewardTotals, setRewardTotals] = useState<Map<string, { policy: number; currency: string }>>(new Map())
  const [selectedReferrer, setSelectedReferrer] = useState<ReferrerRow | null>(null)
  const [refereeDetails, setRefereeDetails] = useState<RefereeDetail[]>([])
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [expandedRefereeId, setExpandedRefereeId] = useState<string | null>(null)
  const [policyCurrency, setPolicyCurrency] = useState("USD")
  const [referrerDialogOpen, setReferrerDialogOpen] = useState(false)
  const shownReferrer = useLastValue(selectedReferrer)
  /** Hints per invited account; empty when nothing matches or they could not be read. */
  const [flags, setFlags] = useState<Record<string, ReferralFlag[]>>({})
  const [onlyFlagged, setOnlyFlagged] = useState(false)

  useEffect(() => {
    let live = true
    void officeFetch("/api/admin/referrals/flags")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (live && d?.flags) setFlags(d.flags) })
      .catch(() => {})
    return () => { live = false }
  }, [])

  useEffect(() => {
    const loadRewards = async () => {
      const { data: rows } = await supabase.from("referral_rewards").select("referrer_user_id, referee_user_id, amount_policy_currency, policy_currency")
      const map = new Map<string, { policy: number; currency: string }>()
      for (const r of rows || []) {
        const id = r.referrer_user_id as string
        const prev = map.get(id) || { policy: 0, currency: (r.policy_currency as string) || "USD" }
        prev.policy += Number(r.amount_policy_currency || 0)
        map.set(id, prev)
      }
      setRewardTotals(map)
      const byReferee = new Map<string, { amount: number; currency: string }>()
      for (const r of rows || []) {
        const id = r.referee_user_id as string
        const prev = byReferee.get(id) || { amount: 0, currency: (r.policy_currency as string) || "USD" }
        prev.amount += Number(r.amount_policy_currency || 0)
        byReferee.set(id, prev)
      }
      setRefereeRewards(byReferee)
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

  // one row per invited account, newest first (the store lists users that way)
  const invites = useMemo(() => {
    const users: any[] = data?.users || []
    const byId = new Map(users.map((u) => [u.id, u]))
    return users.filter((u) => u.referred_by_user_id).map((u) => ({ friend: u, inviter: byId.get(u.referred_by_user_id) }))
  }, [data?.users])

  useEffect(() => {
    let stale = false
    const ids: string[] = invites.map((i) => i.friend.id)
    const load = async () => {
      const found = new Set<string>()
      for (let at = 0; at < ids.length; at += 100) {
        for (let from = 0; ; from += 1000) {
          const { data: txs, error } = await supabase
            .from("transactions")
            .select("user_id, reference")
            .in("user_id", ids.slice(at, at + 100))
            .eq("status", "completed")
            .range(from, from + 999)
          if (error) return
          for (const t of txs || []) if (!(t.reference as string | undefined)?.startsWith(REFERRAL_PAYOUT_PREFIX)) found.add(t.user_id as string)
          if ((txs || []).length < 1000) break
        }
      }
      if (!stale) setSenders(found)
    }
    void load()
    return () => { stale = true }
  }, [invites])

  const sent = (friend: any) => Boolean(friend.referral_first_qualifying_completed_at) || refereeRewards.has(friend.id) || Boolean(senders?.has(friend.id))
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime()
  const invitedThisMonth = invites.filter((i) => new Date(i.friend.created_at).getTime() >= monthStart).length
  const fullName = (u: any) => (u ? `${u.first_name || ""} ${u.last_name || ""}`.trim() || u.email : "-")
  const q = searchTerm.toLowerCase()
  const flaggedCount = invites.filter((i) => flags[i.friend.id]?.length).length
  const shownFlagged = onlyFlagged ? invites.filter((i) => flags[i.friend.id]?.length) : invites
  const matchedInvites = q
    ? shownFlagged.filter(({ friend, inviter }) => [fullName(friend), friend.email, fullName(inviter), inviter?.email, inviter?.referral_slug].some((v) => String(v || "").toLowerCase().includes(q)))
    : shownFlagged
  const openReferrer = (id: string) => {
    const row = referrers.find((r) => r.id === id)
    if (!row) return
    void loadReferrerDetail(row)
    setReferrerDialogOpen(true)
  }

  const formatTs = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleString(intlLocale("en-US"), { month: "short", day: "2-digit", year: "numeric", hour: "numeric", minute: "2-digit" })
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

  const ref = refereeDetails.find((r) => r.id === expandedRefereeId) ?? null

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
        <div className="space-y-6"><PageHeader title={t("Referrals")} /><div className="rounded-lg border bg-card"><EmptyState icon={Gift} title={t("No data available")} hint={t("Referral data could not be loaded. Refresh the page to try again.")} /></div></div>
      </OfficeDashboardLayout>
    )
  }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title={t("Referrals")}
          description={t("Who invited whom, and the rewards earned.")}
          actions={can("settings.manage") ? <Button asChild><Link href="/settings?tab=referrals">{t("Edit rules")}</Link></Button> : null}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(2,minmax(0,max-content))]">
          <StatTile label={t("Invited this month")} value={invitedThisMonth} />
          <StatTile label={t("Converted")} value={senders ? invites.filter((i) => sent(i.friend)).length : "-"} note={t("Invited accounts with a completed transfer, all time")} />
        </div>

        <Tabs value={view} onValueChange={setView}>
          <TabsList>
            <TabsTrigger value="referrals">{t("Referrals")}</TabsTrigger>
            <TabsTrigger value="referrers">{t("Referrers")}</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input type="search" placeholder={t("Search by name, email or slug")} aria-label={t("Search referrers")} value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="h-10 pl-9" />
          </div>
          {searchTerm && (
            <Button variant="ghost" className="h-10" onClick={() => setSearchTerm("")}><X className="mr-1 h-4 w-4" aria-hidden />{t("Clear")}</Button>
          )}
          {view === "referrals" && flaggedCount > 0 ? (
            <Button variant={onlyFlagged ? "default" : "outline"} className="h-10" aria-pressed={onlyFlagged} onClick={() => setOnlyFlagged((v) => !v)}>
              {t("To check ({n})", { n: flaggedCount })}
            </Button>
          ) : null}
        </div>

        {view === "referrals" && flaggedCount > 0 ? (
          <p className="text-sm text-muted-foreground">{t("The marks are hints worth a look, not proof. Nothing is blocked or changed because of them.")}</p>
        ) : null}

        {view === "referrals" && (
          <Card className="gap-0 overflow-hidden py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-40">{t("Inviter")}</TableHead>
                  <TableHead className="min-w-40">{t("Friend")}</TableHead>
                  <TableHead>{t("Event")}</TableHead>
                  <TableHead className="text-right">{t("Reward")}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {matchedInvites.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={5} className="p-0">
                      <EmptyState icon={Gift} title={searchTerm ? t("No referrals match your search") : t("No referrals yet")} hint={searchTerm ? t("Try a different name, email or slug.") : t("Invited accounts appear here.")} />
                    </TableCell>
                  </TableRow>
                ) : (
                  matchedInvites.slice(0, shownInvites).map(({ friend, inviter }) => {
                    const reward = refereeRewards.get(friend.id)
                    return (
                      <RecordRow key={friend.id} onOpen={() => openReferrer(friend.referred_by_user_id)}>
                        <TableCell className="font-medium">{fullName(inviter)}</TableCell>
                        <TableCell>{fullName(friend)}<CheckHints flags={flags[friend.id]} /></TableCell>
                        <TableCell className="whitespace-nowrap">{sent(friend) ? t("First transfer") : t("Joined##event")}</TableCell>
                        <TableCell className="whitespace-nowrap text-right tabular-nums">{reward ? formatCurrency(reward.amount, reward.currency) : "-"}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={reward ? "border-transparent bg-success-surface text-success-text" : "border-transparent bg-warning-surface text-warning-text"}>{reward ? t("Rewarded") : t("Pending##reward")}</Badge>
                        </TableCell>
                      </RecordRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
            {matchedInvites.length > shownInvites && (
              <div className="border-t p-3 text-center">
                <Button variant="outline" onClick={() => setShownInvites((n) => n + INVITES_PAGE)}>{t("Show more")}</Button>
              </div>
            )}
          </Card>
        )}

        {view === "referrers" && (
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-40">{t("Referrer")}</TableHead>
                <TableHead>{t("Email")}</TableHead>
                <TableHead>{t("Link slug")}</TableHead>
                <TableHead className="text-right">{t("Referees")}</TableHead>
                <TableHead className="text-right whitespace-nowrap">{t("Total rewards ({currency})", { currency: policyCurrency })}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={5} className="p-0">
                    <EmptyState
                      icon={Gift}
                      title={searchTerm ? t("No referrers match your search") : t("No referrers yet")}
                      hint={searchTerm ? t("Try a different name, email or slug.") : t("Users who have invited at least one account appear here.")}
                    />
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((r) => (
                  <RecordRow key={r.id} onOpen={() => { void loadReferrerDetail(r); setReferrerDialogOpen(true) }}>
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
                  </RecordRow>
                ))
              )}
            </TableBody>
          </Table>
          {filtered.length > 0 && (
            <p className="border-t px-4 py-3 text-sm text-muted-foreground tabular-nums">{tn(filtered.length, "{n} referrer", "{n} referrers", { n: filtered.length })}</p>
          )}
        </Card>
        )}

        <Sheet
          open={referrerDialogOpen}
          onOpenChange={(o) => { setReferrerDialogOpen(o); if (!o) setExpandedRefereeId(null) }}
          size="lg"
          title={ref ? `${ref.first_name} ${ref.last_name}` : t("Referrer: {name}", { name: `${shownReferrer?.first_name ?? ""} ${shownReferrer?.last_name ?? ""}` })}
          description={ref ? t("{email} · invited by {name}", { email: ref.email, name: `${shownReferrer?.first_name ?? ""} ${shownReferrer?.last_name ?? ""}` }) : undefined}
        >
          {shownReferrer && (ref ? (
            <div className="space-y-4">
              <Button variant="ghost" size="sm" className="-ml-2" onClick={() => setExpandedRefereeId(null)}>
                <ArrowLeft className="h-4 w-4" aria-hidden />{t("All invited users")}
              </Button>
              <CheckHints flags={flags[ref.id]} />
                                    <div className="space-y-6">
                                      <div>
                                        <p className="text-xs font-medium text-muted-foreground mb-2">{t("Their completed sends")}</p>
                                        {ref.sends.length === 0 ? (
                                          <p className="text-xs text-muted-foreground">{t("No completed sends yet.")}</p>
                                        ) : (
                                          <Table>
                                            <TableHeader>
                                              <TableRow>
                                                <TableHead className="text-xs">{t("Txn ID")}</TableHead>
                                                <TableHead className="text-xs">{t("Date")}</TableHead>
                                                <TableHead className="text-right text-xs tabular-nums">{t("Send##amount")}</TableHead>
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
                                        <p className="text-xs font-medium text-muted-foreground mb-2">{t("Rewards to referrer from this user")}</p>
                                        {ref.rewards.length === 0 ? (
                                          <p className="text-xs text-muted-foreground">{t("No rewards yet.")}</p>
                                        ) : (
                                          <Table>
                                            <TableHeader>
                                              <TableRow>
                                                <TableHead className="text-xs">{t("Type")}</TableHead>
                                                <TableHead className="text-xs">{t("From txn")}</TableHead>
                                                <TableHead className="text-right text-xs tabular-nums">{t("Amount")}</TableHead>
                                              </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                              {ref.rewards.map((rw) => (
                                                <TableRow key={rw.id}>
                                                  <TableCell className="text-xs">
                                                    <Badge variant="secondary" className="text-xs">
                                                      {t(REFERRAL_REWARD_TYPE_LABEL[rw.reward_type] ?? rw.reward_type)}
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
            </div>
          ) : (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <h3 className="text-sm font-medium text-muted-foreground">{t("Contact")}</h3>
                    <div className="flex items-center gap-2 text-sm">
                      <User className="h-4 w-4 text-muted-foreground" />
                      {shownReferrer.first_name} {shownReferrer.last_name}
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      {shownReferrer.email}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-sm font-medium text-muted-foreground">{t("Referral link")}</h3>
                    <p className="text-sm">
                      {t("Slug:")}{" "}
                      {shownReferrer.referral_slug ? (
                        <code className="rounded bg-refer-surface px-2 py-0.5 text-xs text-foreground">{shownReferrer.referral_slug}</code>
                      ) : (
                        "-"
                      )}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t("Total credited (policy): {amount}", { amount: formatCurrency(shownReferrer.totalEarnedPolicy, shownReferrer.policyCurrency) })}
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-medium text-muted-foreground">{t("Invited users and activity")}</h3>
                  <p className="text-xs text-muted-foreground mb-2">
                    {t("Per referee: completed sends (excluding referral withdrawals) and rewards earned by the referrer from that referee's send volume. Open one to see the detail.")}
                  </p>
                  {loadingDetail ? (
                    <div className="space-y-2 py-2" aria-busy="true" aria-label={t("Loading referees")}><Skeleton className="h-9 w-full" /><Skeleton className="h-9 w-full" /><Skeleton className="h-9 w-full" /></div>
                  ) : refereeDetails.length === 0 ? (
                    <EmptyState icon={User} title={t("No invited users yet")} />
                  ) : (
                    <div className="overflow-hidden rounded-lg border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{t("Name")}</TableHead>
                            <TableHead>{t("Email")}</TableHead>
                            <TableHead className="text-right">{t("Completed sends")}</TableHead>
                            <TableHead className="text-right">{t("Rewards ({currency})", { currency: policyCurrency })}</TableHead>
                            <TableHead className="w-8" />
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {refereeDetails.map((invitee) => (
                            <RecordRow key={invitee.id} onOpen={() => setExpandedRefereeId(invitee.id)}>
                              <TableCell className="font-medium">{invitee.first_name} {invitee.last_name}</TableCell>
                              <TableCell className="text-sm text-muted-foreground">{invitee.email}</TableCell>
                              <TableCell className="text-right tabular-nums">{invitee.completedSendCount}</TableCell>
                              <TableCell className="text-right tabular-nums">{formatCurrency(invitee.earnedPolicy, policyCurrency)}</TableCell>
                              <TableCell><ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden /></TableCell>
                            </RecordRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </div>
              </div>
          ))}
        </Sheet>
      </div>
    </OfficeDashboardLayout>
  )
}
