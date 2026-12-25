"use client"

import { Sheet } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import type React from "react"
import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { api } from "@/components/merchants/merchant-lib"
import { ago } from "@/components/records/record-ui"
import { Card } from "@/components/ui/card"
import { Panel } from "@/components/office/panel"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { EmptyState } from "@/components/office/empty-state"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Checkbox } from "@/components/ui/checkbox"
import { Plus, MoreHorizontal, Edit, Pause, Trash2, Loader2, TrendingUp } from "lucide-react"
import { useOfficeData } from "@/hooks/use-office-data"
import { officeDataStore } from "@/lib/office-data-store"
import { usePermissions } from "@/lib/permissions"
import { OfficeRatesTabSkeleton } from "@/components/office-rates-skeleton"
import { intlLocale, t } from "@/lib/i18n"
import { MOBILE_MONEY } from "@ciuna/shared"

/** What Ciuna keeps against the market, as a share of the market rate. Negative means a loss. */
export function rateMargin(rate: unknown, market: unknown): number | null {
  const r = Number(rate), m = Number(market)
  return r > 0 && m > 0 ? 1 - r / m : null
}
interface ProposedRate { from_currency: string; to_currency: string; rate: number; requested_at: string; mine: boolean }
const percent = (v: number, signed = false) => v.toLocaleString(intlLocale("en-US"), { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 2, ...(signed ? { signDisplay: "exceptZero" as const } : {}) })
const rateText = (v: unknown) => Number(v).toLocaleString(intlLocale(), { maximumFractionDigits: 6 })

export type OfficeRatesPanelProps = {
  /** Matches other settings tabs: wait until `loadAllData` finishes before showing live data. */
  settingsBootComplete: boolean
}

export function OfficeRatesPanel({ settingsBootComplete }: OfficeRatesPanelProps) {
  const { data, loading } = useOfficeData()
  const { can } = usePermissions()
  const canRates = can("rates.manage")
  const [error, setError] = useState<string | null>(null)
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : t("Could not save. Try again."))
  const [selectedCurrency, setSelectedCurrency] = useState<any>(null)
  const [isEditingRates, setIsEditingRates] = useState(false)
  const [isAddingCurrency, setIsAddingCurrency] = useState(false)
  const [newCurrencyData, setNewCurrencyData] = useState({
    code: "",
    name: "",
    symbol: "",
    flag_svg: "",
    can_send: true,
    can_receive: true,
  })
  const [rateUpdates, setRateUpdates] = useState<any>({})
  const [saving, setSaving] = useState(false)
  const [currencySettings, setCurrencySettings] = useState<{ can_send: boolean; can_receive: boolean; mobile_money_payouts?: boolean }>({
    can_send: true,
    can_receive: true,
  })
  const [receiveCompletionTimer, setReceiveCompletionTimer] = useState({ hours: 1, minutes: 0, seconds: 0 })

  const secondsToTime = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600)
    const minutes = Math.floor((totalSeconds % 3600) / 60)
    const seconds = totalSeconds % 60
    return { hours, minutes, seconds }
  }

  const timeToSeconds = (hours: number, minutes: number, seconds: number) =>
    hours * 3600 + minutes * 60 + seconds

  const optionalReceiveBound = (raw: string | undefined): number | null => {
    if (raw == null || String(raw).trim() === "") return null
    const n = Number.parseFloat(raw)
    return Number.isFinite(n) ? n : null
  }

  const currencies = data?.currencies ?? []
  const exchangeRates = data?.exchangeRates ?? []

  /** Latest row touch on `exchange_rates` (cron rate-sync / office edits) — matches pre–settings-UX subtitle behavior. */
  const lastRatesUpdateAt = useMemo(() => {
    let maxMs = 0
    for (const r of exchangeRates) {
      const raw = r.updated_at ?? r.created_at
      if (raw == null) continue
      const ms = new Date(raw as string).getTime()
      if (Number.isFinite(ms) && ms > maxMs) maxMs = ms
    }
    return maxMs > 0 ? new Date(maxMs) : null
  }, [exchangeRates])

  /** New rates waiting for a second person, by corridor. */
  const [proposed, setProposed] = useState<Record<string, ProposedRate>>({})
  useEffect(() => {
    if (!canRates) return
    void api<{ requests: { kind: string; payload: any; requested_at: string; mine: boolean }[] }>("/api/admin/approvals?status=pending").then((r) => {
      if (!r.ok || !Array.isArray(r.data.requests)) return
      const next: Record<string, ProposedRate> = {}
      // Newest first, so the first one seen for a corridor is the current proposal.
      for (const q of r.data.requests) if (q.kind === "exchange_rates.upsert") for (const x of q.payload?.rates || []) {
        const now = exchangeRates.find((e: any) => e.from_currency === x.from_currency && e.to_currency === x.to_currency)
        if (Number(now?.rate) !== Number(x.rate)) next[`${x.from_currency}>${x.to_currency}`] ??= { ...x, requested_at: q.requested_at, mine: q.mine === true }
      }
      setProposed(next)
    })
  }, [canRates, exchangeRates, saving])
  const waiting = Object.keys(proposed).length

  const showSkeleton = !settingsBootComplete || (loading && !data)

  const handleAddCurrency = async () => {
    try {
      setSaving(true)

      const currencyData = {
        code: newCurrencyData.code.toUpperCase(),
        name: newCurrencyData.name,
        symbol: newCurrencyData.symbol,
        flag_svg:
          newCurrencyData.flag_svg ||
          `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 32 32"><rect width="32" height="32" fill="#ccc"/></svg>`,
        status: "active",
        can_send: newCurrencyData.can_send ?? true,
        can_receive: newCurrencyData.can_receive ?? true,
      }

      setError(null)
      await officeDataStore.addCurrency(currencyData)

      // Create default exchange rates for the new currency
      const existingCurrencies = currencies.filter((c: any) => c.code !== newCurrencyData.code.toUpperCase())
      const newRates = []

      // Add rates FROM new currency TO existing currencies
      for (const currency of existingCurrencies) {
        newRates.push({
          from_currency: newCurrencyData.code.toUpperCase(),
          to_currency: currency.code,
          rate: 1,
          fee_type: "free",
          fee_amount: 0,
          min_amount: 10,
          max_amount: 1000000,
          logistics_fee_type: "free",
          logistics_fee_amount: 0,
          status: "active",
        })
      }

      // Add rates FROM existing currencies TO new currency
      for (const currency of existingCurrencies) {
        newRates.push({
          from_currency: currency.code,
          to_currency: newCurrencyData.code.toUpperCase(),
          rate: 1,
          fee_type: "free",
          fee_amount: 0,
          min_amount: 10,
          max_amount: 1000000,
          logistics_fee_type: "free",
          logistics_fee_amount: 0,
          status: "active",
        })
      }

      if (newRates.length > 0) {
        await officeDataStore.updateExchangeRates(newRates)
      }

      setNewCurrencyData({ code: "", name: "", symbol: "", flag_svg: "", can_send: true, can_receive: true })
      setIsAddingCurrency(false)
    } catch (error) {
      fail(error)
    } finally {
      setSaving(false)
    }
  }

  /** The corridor the sheet was opened from: listed first. Display only, the save is unchanged. */
  const [focusTo, setFocusTo] = useState<string | null>(null)

  const handleEditRates = (currency: any, toCode: string | null = null) => {
    setFocusTo(toCode)
    setSelectedCurrency(currency)
    const currencyRates = exchangeRates.filter((rate: any) => rate.from_currency === currency.code)
    const updates: any = {}

    currencyRates.forEach((rate: any) => {
      updates[rate.to_currency] = {
        rate: rate.rate.toString(),
        feeType: rate.fee_type,
        feeAmount: rate.fee_amount.toString(),
        minAmount: (rate.min_amount || 0).toString(),
        maxAmount: (rate.max_amount || 1000000).toString(),
        bankReceiveMin: rate.bank_receive_min != null ? String(rate.bank_receive_min) : "",
        bankReceiveMax: rate.bank_receive_max != null ? String(rate.bank_receive_max) : "",
        cashReceiveMin: rate.cash_receive_min != null ? String(rate.cash_receive_min) : "",
        cashReceiveMax: rate.cash_receive_max != null ? String(rate.cash_receive_max) : "",
        logisticsFeeType: rate.logistics_fee_type ?? "free",
        logisticsFeeAmount: (rate.logistics_fee_amount ?? 0).toString(),
      }
    })

    setRateUpdates(updates)
    setCurrencySettings({
      can_send: currency.can_send ?? true,
      can_receive: currency.can_receive ?? true,
      // Only where the network list knows the currency, and only once mobile-money.sql has run.
      mobile_money_payouts: MOBILE_MONEY[currency.code] ? currency.mobile_money_payouts : undefined,
    })
    setReceiveCompletionTimer(secondsToTime(currency.receive_completion_timer_seconds ?? 3600))
    setIsEditingRates(true)
  }

  const handleSaveRates = async () => {
    try {
      setSaving(true)
      setError(null)
      const updates = []

      for (const [toCurrency, rateData] of Object.entries(rateUpdates)) {
        const rateInfo = rateData as any
        const existingRate = exchangeRates.find(
          (r: any) => r.from_currency === selectedCurrency.code && r.to_currency === toCurrency,
        )
        const metadata =
          existingRate?.metadata && typeof existingRate.metadata === "object" && !Array.isArray(existingRate.metadata)
            ? { ...(existingRate.metadata as Record<string, unknown>) }
            : ({} as Record<string, unknown>)

        updates.push({
          from_currency: selectedCurrency.code,
          to_currency: toCurrency,
          rate: Number.parseFloat(rateInfo.rate),
          fee_type: rateInfo.feeType,
          fee_amount: Number.parseFloat(rateInfo.feeAmount || "0"),
          min_amount: Number.parseFloat(rateInfo.minAmount || "0"),
          max_amount: Number.parseFloat(rateInfo.maxAmount || "1000000"),
          bank_receive_min: optionalReceiveBound(rateInfo.bankReceiveMin),
          bank_receive_max: optionalReceiveBound(rateInfo.bankReceiveMax),
          cash_receive_min: optionalReceiveBound(rateInfo.cashReceiveMin),
          cash_receive_max: optionalReceiveBound(rateInfo.cashReceiveMax),
          logistics_fee_type: rateInfo.logisticsFeeType ?? "free",
          logistics_fee_amount: Number.parseFloat(rateInfo.logisticsFeeAmount || "0"),
          metadata,
          status: "active",
          updated_at: new Date().toISOString(),
        })
      }

      if (updates.length > 0) {
        await officeDataStore.updateExchangeRates(updates)
      }

      // Update currency send/receive settings
      if (selectedCurrency) {
        await officeDataStore.updateCurrency(selectedCurrency.id, {
          can_send: currencySettings.can_send,
          can_receive: currencySettings.can_receive,
          ...(currencySettings.mobile_money_payouts === undefined ? {} : { mobile_money_payouts: currencySettings.mobile_money_payouts }),
          receive_completion_timer_seconds: timeToSeconds(
            receiveCompletionTimer.hours,
            receiveCompletionTimer.minutes,
            receiveCompletionTimer.seconds,
          ),
        })
      }

      setIsEditingRates(false)
      setSelectedCurrency(null)
      setRateUpdates({})
      setCurrencySettings({ can_send: true, can_receive: true })
      setReceiveCompletionTimer({ hours: 1, minutes: 0, seconds: 0 })
    } catch (error) {
      fail(error)
    } finally {
      setSaving(false)
    }
  }

  const handleSuspendCurrency = async (currencyId: string) => {
    try {
      const currency = currencies.find((c: any) => c.id === currencyId)
      if (!currency) return

      const newStatus = currency.status === "active" ? "suspended" : "active"
      setError(null)
      await officeDataStore.updateCurrencyStatus(currencyId, newStatus)
    } catch (error) {
      fail(error)
    }
  }

  const [deletingCurrency, setDeletingCurrency] = useState<any>(null)

  const handleDeleteCurrency = async (currencyId: string) => {
    if (currencies.length <= 2) {
      return
    }

    try {
      setError(null)
      await officeDataStore.deleteCurrency(currencyId)
    } catch (error) {
      fail(error)
    }
  }

  const updateRateField = (toCurrency: string, field: string, value: string) => {
    setRateUpdates((prev: any) => ({
      ...prev,
      [toCurrency]: {
        ...prev[toCurrency],
        [field]: value,
      },
    }))
  }

  const getCurrencyRates = (currencyCode: string) => {
    return exchangeRates
      .filter((rate: any) => rate.from_currency === currencyCode)
      .sort((a: any, b: any) => Number(b.to_currency === focusTo) - Number(a.to_currency === focusTo))
  }

  const byCode = new Map<string, any>(currencies.map((c: any) => [c.code, c]))
  const corridors = exchangeRates
    .filter((r: any) => r.from_currency !== r.to_currency && byCode.has(r.from_currency) && byCode.has(r.to_currency))
    .sort((a: any, b: any) => `${a.from_currency}${a.to_currency}`.localeCompare(`${b.from_currency}${b.to_currency}`))
  const flag = (code: string) => <span aria-hidden className="shrink-0 [&>svg]:block" dangerouslySetInnerHTML={{ __html: byCode.get(code)?.flag_svg ?? "" }} />
  const feeText = (r: any) =>
    r.fee_type === "percentage" ? `${Number(r.fee_amount)}%` : r.fee_type === "fixed" ? `${Number(r.fee_amount).toLocaleString(intlLocale())} ${r.from_currency}` : t("Free")
  const corridorStatus = (r: any) =>
    byCode.get(r.from_currency)?.status !== "active" || byCode.get(r.to_currency)?.status !== "active"
      ? "Suspended"
      : r.status === "active" ? "Live" : String(r.status ?? "-")

  const hasMarket = corridors.some((r: any) => r.market_rate)
  const marketAt = corridors.map((r: any) => r.market_rate_at).filter(Boolean).sort().pop() as string | undefined
  const focus = selectedCurrency ? corridors.find((r: any) => r.from_currency === selectedCurrency.code && r.to_currency === focusTo) : null
  const focusProposal = focus ? proposed[`${focus.from_currency}>${focus.to_currency}`] : undefined

  const lastUpdate = lastRatesUpdateAt ? lastRatesUpdateAt.toLocaleString(intlLocale(), { dateStyle: "medium", timeStyle: "short" }) : "—"
  const addCurrency = canRates ? (
          <Dialog open={isAddingCurrency} onOpenChange={setIsAddingCurrency}>
            <DialogTrigger asChild>
              <Button className="h-10" disabled={!settingsBootComplete}>
                <Plus className="h-4 w-4 mr-2" />
                {t("Add Currency")}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t("Add New Currency")}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="currencyCode">{t("Currency Code *")}</Label>
                  <Input
                    id="currencyCode"
                    value={newCurrencyData.code}
                    onChange={(e) => setNewCurrencyData({ ...newCurrencyData, code: e.target.value })}
                    placeholder={t("e.g., USD")}
                    maxLength={3}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="currencyName">{t("Currency Name *")}</Label>
                  <Input
                    id="currencyName"
                    value={newCurrencyData.name}
                    onChange={(e) => setNewCurrencyData({ ...newCurrencyData, name: e.target.value })}
                    placeholder={t("e.g., US Dollar")}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="currencySymbol">{t("Currency Symbol *")}</Label>
                  <Input
                    id="currencySymbol"
                    value={newCurrencyData.symbol}
                    onChange={(e) => setNewCurrencyData({ ...newCurrencyData, symbol: e.target.value })}
                    placeholder={t("e.g., $")}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="currencyFlag">{t("Flag SVG (Optional)")}</Label>
                  <Input
                    id="currencyFlag"
                    value={newCurrencyData.flag_svg}
                    onChange={(e) => setNewCurrencyData({ ...newCurrencyData, flag_svg: e.target.value })}
                    placeholder={t("SVG code for flag")}
                  />
                </div>
                <div className="flex items-center space-x-6">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="canSend"
                      checked={newCurrencyData.can_send}
                      onCheckedChange={(checked) =>
                        setNewCurrencyData({ ...newCurrencyData, can_send: checked as boolean })
                      }
                    />
                    <Label htmlFor="canSend" className="font-normal cursor-pointer">
                      {t("Can Send")}
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="canReceive"
                      checked={newCurrencyData.can_receive}
                      onCheckedChange={(checked) =>
                        setNewCurrencyData({ ...newCurrencyData, can_receive: checked as boolean })
                      }
                    />
                    <Label htmlFor="canReceive" className="font-normal cursor-pointer">
                      {t("Can Receive")}
                    </Label>
                  </div>
                </div>
                {error ? <p role="alert" className="text-sm text-destructive-text">{error}</p> : null}
                <Button
                  onClick={handleAddCurrency}
                  disabled={!newCurrencyData.code || !newCurrencyData.name || !newCurrencyData.symbol || saving}
                  className="h-10 w-full"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                  {t("Add currency")}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
  ) : null

  return (
    <div className="space-y-4">
        {error && !isEditingRates && !isAddingCurrency ? <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{error}</p> : null}
        {showSkeleton ? (
          <OfficeRatesTabSkeleton />
        ) : (
          <>
            {waiting ? (
              <p role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-warning-surface px-4 py-3 text-sm text-warning-text">
                <span>{t("New rates are waiting for a second person: {n}.", { n: waiting })}</span>
                <Button asChild size="sm" variant="outline"><Link href="/approvals">{t("Open approvals")}</Link></Button>
              </p>
            ) : null}
            {hasMarket && marketAt ? <p className="text-sm text-muted-foreground">{t("Market is the middle of buy and sell offers, before our margin. Checked {age} ago.", { age: ago(marketAt) })}</p> : null}
            {corridors.length > 0 ? (
              <Card className="gap-0 overflow-hidden py-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("Corridor")}</TableHead>
                      {hasMarket ? <TableHead className="text-right">{t("Market")}</TableHead> : null}
                      <TableHead className="text-right">{t("Our rate")}</TableHead>
                      {hasMarket ? <TableHead className="text-right">{t("Margin")}</TableHead> : null}
                      <TableHead className="text-right">{t("Fee")}</TableHead>
                      <TableHead className="text-right">{t("Per transfer")}</TableHead>
                      <TableHead>{t("Status")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {corridors.map((r: any) => (
                      <RecordRow
                        key={`${r.from_currency}-${r.to_currency}`}
                        data-state={isEditingRates && selectedCurrency?.code === r.from_currency && focusTo === r.to_currency ? "selected" : undefined}
                        onOpen={() => handleEditRates(byCode.get(r.from_currency), r.to_currency)}
                      >
                        <TableCell>
                          <span className="flex items-center gap-2 whitespace-nowrap font-medium">
                            {flag(r.from_currency)}{r.from_currency}<span aria-hidden>→</span><span className="sr-only">{t("to##corridor")}</span>{flag(r.to_currency)}{r.to_currency}
                          </span>
                        </TableCell>
                        {hasMarket ? <TableCell className="text-right tabular-nums text-muted-foreground">{r.market_rate ? rateText(r.market_rate) : "—"}</TableCell> : null}
                        <TableCell className="text-right tabular-nums">{rateText(r.rate)}</TableCell>
                        {hasMarket ? <MarginCell rate={r.rate} market={r.market_rate} /> : null}
                        <TableCell className="whitespace-nowrap text-right tabular-nums">{feeText(r)}</TableCell>
                        <TableCell className="whitespace-nowrap text-right tabular-nums">{Number(r.min_amount || 0).toLocaleString(intlLocale())} – {Number(r.max_amount || 1000000).toLocaleString(intlLocale())}</TableCell>
                        <TableCell>
                          {proposed[`${r.from_currency}>${r.to_currency}`] ? <Badge variant="outline" className="border-transparent bg-warning-surface text-warning-text">{t("Pending##change")}</Badge> : <Badge variant="outline" className={corridorStatus(r) === "Live" ? "border-transparent bg-success-surface text-success-text" : "border-transparent bg-destructive-surface text-destructive-text"}>{t(corridorStatus(r))}</Badge>}
                        </TableCell>
                      </RecordRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            ) : null}

            <Panel title={t("Currencies & exchange rates")} aside={addCurrency}>
            <p className="text-xs tabular-nums text-muted-foreground">
              {t("Last update:")} <span className="font-medium text-foreground">{lastUpdate}</span>
            </p>
            <div className="overflow-x-auto rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("Currency")}</TableHead>
                  <TableHead>{t("Code")}</TableHead>
                  <TableHead>{t("Symbol")}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                  <TableHead className="w-[64px] text-right">{t("Actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {currencies.map((currency: any) => (
                  <RecordRow key={currency.id} onOpen={() => handleEditRates(currency)}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div dangerouslySetInnerHTML={{ __html: currency.flag_svg }} />
                        <span className="font-medium">{currency.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono">{currency.code}</TableCell>
                    <TableCell className="font-medium">{currency.symbol}</TableCell>
                    <TableCell>
                      <Badge
                        className={
                          currency.status === "active" ? "bg-success-surface text-success-text" : "bg-destructive-surface text-destructive-text"
                        }
                      >
                        {currency.status === "active" ? t("Active##currency") : t("Suspended##currency")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {canRates ? <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="size-10" aria-label={t("Actions for {name}", { name: currency.name })}>
                            <MoreHorizontal className="h-4 w-4" aria-hidden />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleEditRates(currency)}>
                            <Edit className="h-4 w-4 mr-2" />
                            {t("Edit rates")}
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleSuspendCurrency(currency.id)}>
                            <Pause className="h-4 w-4 mr-2" />
                            {currency.status === "active" ? t("Suspend") : t("Activate")}
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setDeletingCurrency(currency)} className="text-destructive-text">
                            <Trash2 className="h-4 w-4 mr-2" />
                            {t("Delete")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu> : null}
                    </TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
            </div>

            {!showSkeleton && currencies.length === 0 ? (
              <EmptyState icon={TrendingUp} title={t("No currencies yet")} hint={t("Add a currency to configure exchange rates.")} />
            ) : null}

            </Panel>

            <AlertDialog open={!!deletingCurrency} onOpenChange={(o) => { if (!o) setDeletingCurrency(null) }}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t("Delete this currency?")}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {deletingCurrency ? t("{name} ({code}) and all its exchange rates will be deleted. This cannot be undone.", { name: deletingCurrency.name, code: deletingCurrency.code }) : null}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={() => {
                      const id = deletingCurrency?.id
                      setDeletingCurrency(null)
                      if (id) void handleDeleteCurrency(id)
                    }}
                  >
                    {t("Delete currency")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <Sheet
              open={isEditingRates}
              onOpenChange={setIsEditingRates}
              size="xl"
              description={selectedCurrency ? t("Saving updates every corridor from {code}.", { code: selectedCurrency.code }) : undefined}
              title={t("Edit exchange rates: {name} ({code})", { name: selectedCurrency?.name ?? "", code: selectedCurrency?.code ?? "" })}
              bodyClassName="space-y-6 [&_input[type=number]]:[-moz-appearance:textfield] [&_input[type=number]::-webkit-inner-spin-button]:appearance-none [&_input[type=number]::-webkit-outer-spin-button]:appearance-none [&_input]:focus-visible:ring-0 [&_input]:focus-visible:ring-offset-0 [&_input]:focus-visible:border-primary [&_select]:focus-visible:ring-0 [&_select]:focus-visible:ring-offset-0 [&_select]:focus-visible:outline-none [&_select]:focus-visible:border-primary"
              footer={
                <>
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => {
                    setIsEditingRates(false)
                    setReceiveCompletionTimer({ hours: 1, minutes: 0, seconds: 0 })
                  }}
                  disabled={saving}
                  className="flex-1"
                >
                  {t("Cancel")}
                </Button>
                {error ? <p role="alert" className="order-first w-full text-sm text-destructive-text">{error}</p> : null}
                {canRates ? <Button
                  onClick={handleSaveRates}
                  size="lg"
                  className="flex-1"
                  disabled={saving}
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                  {t("Save changes")}
                </Button> : null}
                </>
              }
            >
              {focus && (focus.market_rate || focusProposal) ? (
                <dl className="grid gap-x-6 gap-y-2 rounded-xl bg-muted px-4 py-3 text-sm sm:grid-cols-2" data-testid="corridor-summary">
                  <Fact label={t("Corridor")}>{focus.from_currency} → {focus.to_currency}</Fact>
                  <Fact label={t("Current")}>{rateText(focus.rate)}</Fact>
                  {focus.market_rate ? <Fact label={t("Market")}>{rateText(focus.market_rate)}</Fact> : null}
                  {rateMargin(focus.rate, focus.market_rate) !== null ? <Fact label={t("Margin")}>{percent(rateMargin(focus.rate, focus.market_rate)!)}</Fact> : null}
                  {focusProposal ? (
                    <>
                      <Fact label={t("Proposed")}>{rateText(focusProposal.rate)}</Fact>
                      <Fact label={t("Change")}>{percent(Number(focusProposal.rate) / Number(focus.rate) - 1, true)}</Fact>
                      {rateMargin(focusProposal.rate, focus.market_rate) !== null ? <Fact label={t("Margin after")}>{percent(rateMargin(focusProposal.rate, focus.market_rate)!)}</Fact> : null}
                      <p className="text-muted-foreground sm:col-span-2">
                        {focusProposal.mine ? t("You proposed this {age} ago. Someone else has to approve it.", { age: ago(focusProposal.requested_at) }) : t("Proposed {age} ago. Needs a second approver.", { age: ago(focusProposal.requested_at) })}{" "}
                        <Link href="/approvals" className="font-semibold text-primary-text underline">{t("Open approvals")}</Link>
                      </p>
                    </>
                  ) : null}
                </dl>
              ) : null}
              <div className="flex flex-wrap items-end gap-4 border-b pb-4">
              <div className="flex shrink-0 items-center gap-2">
                <Checkbox
                  id="editCanSend"
                  checked={currencySettings.can_send}
                  onCheckedChange={(checked) =>
                    setCurrencySettings({ ...currencySettings, can_send: checked as boolean })
                  }
                />
                <Label htmlFor="editCanSend" className="cursor-pointer text-sm font-normal whitespace-nowrap">
                  {t("Can Send")}
                </Label>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Checkbox
                  id="editCanReceive"
                  checked={currencySettings.can_receive}
                  onCheckedChange={(checked) =>
                    setCurrencySettings({ ...currencySettings, can_receive: checked as boolean })
                  }
                />
                <Label htmlFor="editCanReceive" className="cursor-pointer text-sm font-normal whitespace-nowrap">
                  {t("Can Receive")}
                </Label>
              </div>
              {currencySettings.mobile_money_payouts === undefined ? null : (
                <div className="flex shrink-0 items-center gap-2">
                  <Checkbox
                    id="editMobileMoney"
                    checked={currencySettings.mobile_money_payouts}
                    onCheckedChange={(checked) => setCurrencySettings({ ...currencySettings, mobile_money_payouts: checked === true })}
                  />
                  <Label htmlFor="editMobileMoney" className="cursor-pointer text-sm font-normal whitespace-nowrap">
                    {t("Mobile money payouts")}
                  </Label>
                </div>
              )}
              <div className="flex shrink-0 items-end gap-1.5 border-l pl-3">
                <div className="grid w-11 shrink-0 gap-0.5">
                  <Label htmlFor="rateTimerHours" className="text-[10px] font-medium uppercase text-muted-foreground">
                    {t("H##hours")}
                  </Label>
                  <Input
                    id="rateTimerHours"
                    type="number"
                    min={0}
                    className="h-8 px-1.5 text-center text-sm tabular-nums"
                    value={receiveCompletionTimer.hours}
                    onChange={(e) =>
                      setReceiveCompletionTimer({
                        ...receiveCompletionTimer,
                        hours: Math.max(0, Number.parseInt(e.target.value, 10) || 0),
                      })
                    }
                  />
                </div>
                <div className="grid w-11 shrink-0 gap-0.5">
                  <Label htmlFor="rateTimerMinutes" className="text-[10px] font-medium uppercase text-muted-foreground">
                    {t("M##minutes")}
                  </Label>
                  <Input
                    id="rateTimerMinutes"
                    type="number"
                    min={0}
                    max={59}
                    className="h-8 px-1.5 text-center text-sm tabular-nums"
                    value={receiveCompletionTimer.minutes}
                    onChange={(e) =>
                      setReceiveCompletionTimer({
                        ...receiveCompletionTimer,
                        minutes: Math.max(0, Math.min(59, Number.parseInt(e.target.value, 10) || 0)),
                      })
                    }
                  />
                </div>
                <div className="grid w-11 shrink-0 gap-0.5">
                  <Label htmlFor="rateTimerSeconds" className="text-[10px] font-medium uppercase text-muted-foreground">
                    {t("S##seconds")}
                  </Label>
                  <Input
                    id="rateTimerSeconds"
                    type="number"
                    min={0}
                    max={59}
                    className="h-8 px-1.5 text-center text-sm tabular-nums"
                    value={receiveCompletionTimer.seconds}
                    onChange={(e) =>
                      setReceiveCompletionTimer({
                        ...receiveCompletionTimer,
                        seconds: Math.max(0, Math.min(59, Number.parseInt(e.target.value, 10) || 0)),
                      })
                    }
                  />
                </div>
              </div>
              </div>
              <div className="space-y-4">
                {getCurrencyRates(selectedCurrency?.code || "").map((rate: any) => {
                  const current = Number(rate.rate)
                  const next = Number.parseFloat(rateUpdates[rate.to_currency]?.rate)
                  const change = current > 0 && Number.isFinite(next) && next !== current ? ((next - current) / current) * 100 : null
                  return (
                  <div key={rate.to_currency} className="space-y-4 rounded-2xl border bg-card p-4">
                    <div className="flex items-center gap-2 text-lg font-medium">
                      <span>{selectedCurrency.code}</span>
                      <span>→</span>
                      <span>{rate.to_currency}</span>
                    </div>

                    {change !== null ? (
                      <dl className="divide-y text-sm font-semibold">
                        {([[t("Current"), String(rate.rate)], [t("New##rate"), rateUpdates[rate.to_currency].rate], [t("Change##rate"), `${change > 0 ? "+" : ""}${change.toFixed(2)}%`]] as const).map(([label, value]) => (
                          <div key={label} className="flex items-center justify-between gap-3 py-2">
                            <dt>{label}</dt>
                            <dd className="tabular-nums">{value}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : null}

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                      <div className="space-y-2">
                        <Label>{t("Exchange Rate")}</Label>
                        <Input
                          type="number"
                          step="0.0001"
                          value={rateUpdates[rate.to_currency]?.rate || rate.rate}
                          onChange={(e) => updateRateField(rate.to_currency, "rate", e.target.value)}
                          placeholder="0.0000"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label>{t("Fee Type")}</Label>
                        <select
                          value={rateUpdates[rate.to_currency]?.feeType || rate.fee_type}
                          onChange={(e) => updateRateField(rate.to_currency, "feeType", e.target.value)}
                          className="w-full p-2 border border-border rounded-md"
                        >
                          <option value="free">{t("Free")}</option>
                          <option value="fixed">{t("Fixed Amount")}</option>
                          <option value="percentage">{t("Percentage")}</option>
                        </select>
                      </div>

                      <div className="space-y-2">
                        <Label>
                          {t("Fee Amount")}{" "}
                          {(rateUpdates[rate.to_currency]?.feeType || rate.fee_type) === "percentage"
                            ? "(%)"
                            : `(${selectedCurrency.code})`}
                        </Label>
                        <Input
                          type="number"
                          step={
                            (rateUpdates[rate.to_currency]?.feeType || rate.fee_type) === "percentage" ? "0.1" : "0.01"
                          }
                          value={rateUpdates[rate.to_currency]?.feeAmount || rate.fee_amount}
                          onChange={(e) => updateRateField(rate.to_currency, "feeAmount", e.target.value)}
                          placeholder={
                            (rateUpdates[rate.to_currency]?.feeType || rate.fee_type) === "percentage" ? "1.5" : "10.00"
                          }
                          disabled={(rateUpdates[rate.to_currency]?.feeType || rate.fee_type) === "free"}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label>{t("Min Amount")} ({selectedCurrency.code})</Label>
                        <Input
                          type="number"
                          step="1"
                          value={rateUpdates[rate.to_currency]?.minAmount || rate.min_amount || 0}
                          onChange={(e) => updateRateField(rate.to_currency, "minAmount", e.target.value)}
                          placeholder="100"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label>{t("Max Amount")} ({selectedCurrency.code})</Label>
                        <Input
                          type="number"
                          step="1"
                          value={rateUpdates[rate.to_currency]?.maxAmount || rate.max_amount || 1000000}
                          onChange={(e) => updateRateField(rate.to_currency, "maxAmount", e.target.value)}
                          placeholder="1000000"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="space-y-2">
                        <Label>{t("Bank receive min")} ({rate.to_currency})</Label>
                        <Input
                          type="number"
                          step="0.01"
                          value={rateUpdates[rate.to_currency]?.bankReceiveMin ?? ""}
                          onChange={(e) => updateRateField(rate.to_currency, "bankReceiveMin", e.target.value)}
                          placeholder={t("optional")}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>{t("Bank receive max")} ({rate.to_currency})</Label>
                        <Input
                          type="number"
                          step="0.01"
                          value={rateUpdates[rate.to_currency]?.bankReceiveMax ?? ""}
                          onChange={(e) => updateRateField(rate.to_currency, "bankReceiveMax", e.target.value)}
                          placeholder={t("optional")}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>{t("Cash receive min")} ({rate.to_currency})</Label>
                        <Input
                          type="number"
                          step="0.01"
                          value={rateUpdates[rate.to_currency]?.cashReceiveMin ?? ""}
                          onChange={(e) => updateRateField(rate.to_currency, "cashReceiveMin", e.target.value)}
                          placeholder={t("optional")}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>{t("Cash receive max")} ({rate.to_currency})</Label>
                        <Input
                          type="number"
                          step="0.01"
                          value={rateUpdates[rate.to_currency]?.cashReceiveMax ?? ""}
                          onChange={(e) => updateRateField(rate.to_currency, "cashReceiveMax", e.target.value)}
                          placeholder={t("optional")}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>{t("Logistics fee type")}</Label>
                        <select
                          value={rateUpdates[rate.to_currency]?.logisticsFeeType || "free"}
                          onChange={(e) => updateRateField(rate.to_currency, "logisticsFeeType", e.target.value)}
                          className="w-full p-2 border border-border rounded-md"
                        >
                          <option value="free">{t("Free")}</option>
                          <option value="fixed">{t("Fixed")} ({rate.to_currency})</option>
                          <option value="percentage">{t("Percentage (%)")}</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <Label>
                          {t("Logistics fee amount")}{" "}
                          {(rateUpdates[rate.to_currency]?.logisticsFeeType || "free") === "percentage"
                            ? "(%)"
                            : `(${rate.to_currency})`}
                        </Label>
                        <Input
                          type="number"
                          step={
                            (rateUpdates[rate.to_currency]?.logisticsFeeType || "free") === "percentage"
                              ? "0.1"
                              : "0.01"
                          }
                          value={
                            rateUpdates[rate.to_currency]?.logisticsFeeAmount ??
                            (rate.logistics_fee_amount ?? 0).toString()
                          }
                          onChange={(e) => updateRateField(rate.to_currency, "logisticsFeeAmount", e.target.value)}
                          disabled={(rateUpdates[rate.to_currency]?.logisticsFeeType || "free") === "free"}
                        />
                      </div>
                    </div>
                  </div>
                  )
                })}
              </div>

            </Sheet>
          </>
        )}
    </div>
  )
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{label}</dt><dd className="font-semibold tabular-nums">{children}</dd></div>
}

function MarginCell({ rate, market }: { rate: unknown; market: unknown }) {
  const m = rateMargin(rate, market)
  return <TableCell className={`text-right tabular-nums ${m !== null && m < 0 ? "font-semibold text-destructive-text" : ""}`}>{m === null ? "—" : percent(m)}</TableCell>
}
