"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { ArrowLeft, Landmark, Receipt, Wallet } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ErrorBanner, FinanceStatusBadge, NoticeBanner, VerifiedBadge } from "@/components/finance/finance-ui"
import { fapi, formatDateTime, formatMoney, jsonBody, kindLabel, type PayoutMethod } from "@/components/finance/finance-lib"
import { usePermissions } from "@/lib/permissions"
import { t } from "@/lib/i18n"

interface Balance { currency: string; pending: number; available: number; inPayout: number; paidOut: number; lifetimeNet: number }
interface Earning {
  id: string; order_id: string; currency: string; subtotal: number | string; delivery_fee: number | string
  commission: number | string; net: number | string; status: string; fulfilled_at: string | null; release_at: string | null
  marketplace_orders?: { public_id?: string } | null
}
interface PayoutLite { id: string; currency: string; amount: number | string; fee: number | string; net: number | string; status: string; requested_at: string; paid_at: string | null; reference: string | null }
interface Ledger { balances: Balance[]; earnings: Earning[]; payouts: PayoutLite[]; methods: PayoutMethod[] }

const Th = ({ children, right }: { children: React.ReactNode; right?: boolean }) => <TableHead className={right ? "text-right" : undefined}>{children}</TableHead>
const Num = ({ children }: { children: React.ReactNode }) => <TableCell className="text-right tabular-nums">{children}</TableCell>

export default function MerchantMoneyPage() {
  const { id } = useParams<{ id: string }>()
  const act = usePermissions().can("finance.manage")
  const [name, setName] = useState<string>("")
  const [d, setD] = useState<Ledger | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const res = await fapi<Ledger>(`/api/admin/merchants/${id}/ledger`)
    if (res.ok) { setD(res.data); setError(null) } else setError(res.error)
  }, [id])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    fapi<{ merchant: { display_name: string } }>(`/api/admin/merchants/${id}`).then((r) => { if (r.ok) setName(r.data.merchant.display_name) })
  }, [id])

  const verify = async (m: PayoutMethod, verified: boolean) => {
    setBusy(true); setNotice(null)
    const res = await fapi(`/api/admin/payout-methods/${m.id}/verify`, jsonBody("POST", { verified }))
    setBusy(false)
    if (!res.ok) { setError(res.error); return }
    setError(null); setNotice(verified ? t("Payout method marked verified.") : t("Payout method marked unverified."))
    await load()
  }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <Link href={`/merchants/${id}`} className="inline-flex min-h-10 items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" aria-hidden /><span className="min-w-0 break-words">{name ? t("{name} review page", { name }) : t("Merchant review page")}</span>
        </Link>
        <PageHeader
          title={name ? t("{name}: money", { name }) : t("Merchant money")}
          description={t("Balances, earnings, payouts and payout methods. Amounts are per currency and never converted.")}
        />

        <NoticeBanner message={notice} />
        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{error}</span>
            <Button variant="outline" className="h-9" onClick={() => { void load() }}>{t("Retry")}</Button>
          </div>
        )}
        {!d && !error && (
          <div className="space-y-4" aria-busy="true" aria-label={t("Loading")}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2"><Skeleton className="h-52" /><Skeleton className="h-52" /></div>
            <Skeleton className="h-40" />
          </div>
        )}

        {d && (
          <>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {d.balances.length === 0 && <Card className="md:col-span-2"><EmptyState icon={Wallet} title={t("No balances yet")} hint={t("Balances appear once this merchant has earnings.")} /></Card>}
              {d.balances.map((b) => (
                <Card key={b.currency}>
                  <CardHeader><CardTitle className="text-base font-semibold">{b.currency}</CardTitle></CardHeader>
                  <CardContent>
                    <dl className="divide-y text-sm">
                      {([
                        ["Pending (in hold)", b.pending],
                        ["Available to pay out", b.available],
                        ["In payout", b.inPayout],
                        ["Paid out", b.paidOut],
                        ["Lifetime net", b.lifetimeNet],
                      ] as const).map(([label, v]) => (
                        <div key={label} className="flex items-center justify-between gap-3 py-2">
                          <dt className="text-muted-foreground">{t(label)}</dt>
                          <dd className="tabular-nums font-medium">{formatMoney(v, b.currency)}</dd>
                        </div>
                      ))}
                    </dl>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card>
              <CardHeader><CardTitle className="text-base font-semibold">{t("Payout methods")}</CardTitle></CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader><TableRow><Th>{t("Method")}</Th><Th>{t("Currency")}</Th><Th>{t("Status")}</Th>{act && <Th right>{t("Verified")}</Th>}</TableRow></TableHeader>
                  <TableBody>
                    {d.methods.length === 0 && <TableRow><TableCell colSpan={act ? 4 : 3} className="p-0"><EmptyState icon={Landmark} title={t("No payout methods")} hint={t("The merchant has not added a way to be paid.")} /></TableCell></TableRow>}
                    {d.methods.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell className="whitespace-nowrap">{kindLabel(m.kind)}{m.label ? ` • ${m.label}` : ""}{m.last4 ? ` • ****${m.last4}` : ""}{m.is_default && <span className="ml-2 rounded-full bg-neutral-surface px-2 py-0.5 text-xs text-neutral-text">{t("Default")}</span>}</TableCell>
                        <TableCell>{m.currency}</TableCell>
                        <TableCell><VerifiedBadge verified={m.verified} /></TableCell>
                        {act && (
                          <TableCell className="text-right">
                            <Switch checked={m.verified} disabled={busy} onCheckedChange={(v) => verify(m, v)} aria-label={t("Verified: {method}", { method: m.label || m.kind })} />
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {!act && <p className="px-4 py-3 text-xs text-muted-foreground">{t("Your role can view methods but not verify them.")}</p>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-base font-semibold">{t("Earnings")}</CardTitle></CardHeader>
              <CardContent className="p-0">
                <div className="max-h-96 overflow-auto">
                  <Table>
                    <TableHeader className="sticky top-0 z-10 bg-neutral-surface">
                      <TableRow><Th>{t("Order")}</Th><Th>{t("Fulfilled")}</Th><Th right>{t("Items")}</Th><Th right>{t("Delivery")}</Th><Th right>{t("Ciuna fee")}</Th><Th right>{t("Net")}</Th><Th>{t("Status")}</Th></TableRow>
                    </TableHeader>
                    <TableBody>
                      {d.earnings.length === 0 && <TableRow><TableCell colSpan={7} className="p-0"><EmptyState icon={Receipt} title={t("No earnings yet")} hint={t("Fulfilled orders show up here.")} /></TableCell></TableRow>}
                      {d.earnings.map((e) => (
                        <TableRow key={e.id}>
                          <TableCell className="font-mono text-xs">{e.marketplace_orders?.public_id || e.order_id.slice(0, 8)}</TableCell>
                          <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{formatDateTime(e.fulfilled_at)}</TableCell>
                          <Num>{formatMoney(e.subtotal, e.currency)}</Num>
                          <Num>{formatMoney(e.delivery_fee, e.currency)}</Num>
                          <Num>{formatMoney(e.commission, e.currency)}</Num>
                          <Num>{formatMoney(e.net, e.currency)}</Num>
                          <TableCell>
                            <FinanceStatusBadge status={e.status} />
                            {e.status === "pending" && e.release_at && <div className="text-xs text-muted-foreground">{t("Releases {date}", { date: formatDateTime(e.release_at) })}</div>}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                {d.earnings.length >= 100 && <p className="px-4 py-2 text-xs text-muted-foreground">{t("Showing the latest 100 earnings.")}</p>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-base font-semibold">{t("Payouts")}</CardTitle></CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader><TableRow><Th>{t("Requested")}</Th><Th right>{t("Amount")}</Th><Th right>{t("Fee")}</Th><Th right>{t("Net")}</Th><Th>{t("Status")}</Th><Th>{t("Paid / reference")}</Th></TableRow></TableHeader>
                  <TableBody>
                    {d.payouts.length === 0 && <TableRow><TableCell colSpan={6} className="p-0"><EmptyState icon={Wallet} title={t("No payouts yet")} hint={t("Payout requests from this merchant appear here.")} /></TableCell></TableRow>}
                    {d.payouts.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{formatDateTime(p.requested_at)}</TableCell>
                        <Num>{formatMoney(p.amount, p.currency)}</Num>
                        <Num>{formatMoney(p.fee, p.currency)}</Num>
                        <Num>{formatMoney(p.net, p.currency)}</Num>
                        <TableCell><FinanceStatusBadge status={p.status} /></TableCell>
                        <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{p.paid_at ? formatDateTime(p.paid_at) : "-"}{p.reference ? ` • ${p.reference}` : ""}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </OfficeDashboardLayout>
  )
}
