"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Coins, Lock, Plus, Trash2 } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { PENDING_TEXT, isPendingApproval } from "@/lib/pending-approval"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { NoticeBanner } from "@/components/finance/finance-ui"
import { CURRENCIES, fapi, jsonBody } from "@/components/finance/finance-lib"

interface Settings { payout_hold_days?: number; min_payout?: Record<string, number> }
type MinRow = { currency: string; value: string }

export default function MarketplaceSettingsPage() {
  const [hold, setHold] = useState("2")
  const [mins, setMins] = useState<MinRow[]>([])
  const [forbidden, setForbidden] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [newCur, setNewCur] = useState("")

  const load = useCallback(async () => {
    const res = await fapi<{ settings: Settings }>("/api/admin/marketplace-settings")
    if (res.ok) {
      const s = res.data.settings
      setHold(String(s.payout_hold_days ?? 2))
      setMins(Object.entries(s.min_payout || {}).map(([currency, v]) => ({ currency, value: String(v) })))
      setError(null)
    } else if (res.code === "FORBIDDEN") setForbidden(true)
    else setError(res.error)
    setLoaded(true)
  }, [])
  useEffect(() => { load() }, [load])

  const days = Number(hold)
  const holdBad = hold.trim() === "" || !Number.isInteger(days) || days < 0 || days > 60
  const minBad = mins.some((m) => m.value.trim() === "" || !Number.isFinite(Number(m.value)) || Number(m.value) < 0)
  const available = CURRENCIES.filter((c) => !mins.some((m) => m.currency === c))

  const save = async () => {
    setBusy(true); setError(null); setNotice(null)
    const res = await fapi("/api/admin/marketplace-settings", jsonBody("PUT", {
      payout_hold_days: days,
      min_payout: Object.fromEntries(mins.map((m) => [m.currency, Number(m.value)])),
    }))
    setBusy(false)
    if (!res.ok) { setError(res.error); return }
    setNotice(isPendingApproval(res.data) ? PENDING_TEXT : "Settings saved.")
    await load()
  }

  return (
    <OfficeDashboardLayout>
      <div className="mx-auto max-w-3xl space-y-6">
        <Link href="/fees" className="inline-flex min-h-10 items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" aria-hidden />Fees and commissions
        </Link>
        <PageHeader title="Marketplace money settings" description="Rules that apply to every merchant's earnings and payouts." />

        {forbidden ? (
          <div className="rounded-lg border bg-card" role="alert">
            <EmptyState icon={Lock} title="Super admin only" hint="These settings can only be viewed and changed by a super admin. Your role doesn't have access." />
          </div>
        ) : !loaded ? (
          <div className="space-y-6" aria-busy="true" aria-label="Loading settings"><Skeleton className="h-40" /><Skeleton className="h-56" /></div>
        ) : (
          <>
            <NoticeBanner message={notice} />
            {error && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
                <span>{error}</span>
                <Button variant="outline" className="h-9" onClick={() => { void load() }}>Retry</Button>
              </div>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="text-base font-semibold">Payout hold</CardTitle>
                <p className="text-sm text-muted-foreground">Days an earning stays pending after the order is fulfilled. The hold covers refunds and disputes.</p>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="hold">Hold days</Label>
                  <div className="flex items-center gap-2">
                    <Input id="hold" inputMode="numeric" className="h-10 w-24 tabular-nums" value={hold} onChange={(e) => setHold(e.target.value)} aria-invalid={holdBad} aria-describedby="hold-help" />
                    <span className="text-sm text-muted-foreground">days (0 to 60)</span>
                  </div>
                  <p id="hold-help" className={holdBad ? "text-sm text-destructive-text" : "text-sm text-muted-foreground"}>{holdBad ? "Enter a whole number from 0 to 60." : "Applies to earnings recorded from now on."}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base font-semibold">Minimum payout</CardTitle>
                <p className="text-sm text-muted-foreground">The smallest amount a merchant can request, per currency.</p>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">Requests below it are refused. A currency without a row has no minimum.</p>
                <Table>
                  <TableHeader><TableRow><TableHead>Currency</TableHead><TableHead className="text-right">Minimum</TableHead><TableHead className="w-12" /></TableRow></TableHeader>
                  <TableBody>
                    {mins.length === 0 && <TableRow><TableCell colSpan={3} className="p-0"><EmptyState icon={Coins} title="No minimums set" hint="Merchants can request any amount in these currencies." /></TableCell></TableRow>}
                    {mins.map((m, i) => (
                      <TableRow key={m.currency}>
                        <TableCell className="font-medium">{m.currency}</TableCell>
                        <TableCell className="text-right">
                          <Input inputMode="decimal" className="ml-auto h-10 w-36 text-right tabular-nums" aria-label={`Minimum payout in ${m.currency}`} value={m.value}
                            onChange={(e) => setMins(mins.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
                        </TableCell>
                        <TableCell><Button variant="ghost" size="icon" className="size-10" aria-label={`Remove ${m.currency}`} onClick={() => setMins(mins.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" aria-hidden /></Button></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {available.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Select value={newCur} onValueChange={setNewCur}>
                      <SelectTrigger className="h-10 w-32" aria-label="Currency to add"><SelectValue placeholder="Currency" /></SelectTrigger>
                      <SelectContent>{available.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                    <Button variant="outline" className="h-10" disabled={!newCur} onClick={() => { setMins([...mins, { currency: newCur, value: "0" }]); setNewCur("") }}>
                      <Plus className="mr-1 h-4 w-4" />Add currency
                    </Button>
                  </div>
                )}
                {minBad && <p className="text-sm text-destructive-text" role="alert">Every minimum must be a number, zero or more.</p>}
              </CardContent>
            </Card>

            <div className="flex justify-end"><Button className="h-10 bg-primary text-primary-foreground" disabled={busy || holdBad || minBad} onClick={save}>{busy ? "Saving..." : "Save settings"}</Button></div>
          </>
        )}
      </div>
    </OfficeDashboardLayout>
  )
}
