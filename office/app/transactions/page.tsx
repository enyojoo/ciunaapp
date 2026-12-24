"use client"

import { SavedViews } from "@/components/ui/saved-views"
import { useEffect, useState } from "react"
import Link from "next/link"
import { Search, Download, Receipt, Clock, X, ListFilter, Columns3 } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { RecordRow } from "@/components/office/record-row"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatCurrency } from "@/utils/currency"
import { OfficeTransactionsSkeleton } from "@/components/office-transactions-skeleton"
import { Chips, Row, Rows, Timeline } from "@/components/records/record-ui"
import {
  type CombinedTransaction,
  formatTimestamp,
  getGatewayFlag,
  getStatusBadge,
  mapSendTransaction,
  officeServiceBadgeLabel,
  officeServiceLine,
  officeTotalToPaidSendAmount,
  useTimerText,
  useTransactions,
} from "@/components/transactions/transaction-lib"
import { payout, providerName, rateText, routeText, transactionSteps } from "@/components/transactions/transaction-summary"
import { HoldNotice, OnHoldBadge } from "@/components/transactions/transaction-hold"
import { useTransferHolds } from "@/lib/transfer-holds"
import { t, tn } from "@/lib/i18n"

type TypeFilter = "all" | "send" | "hub" | "food" | "mart" | "referral_payout"
type ChipKey = "all" | "send" | "hub" | "referral_payout" | "failed" | "on_hold"
const COLUMNS = [
  { key: "date", label: "Date" },
  { key: "customer", label: "Customer" },
  { key: "amount", label: "Amount" },
  { key: "route", label: "Route" },
  { key: "provider", label: "Provider" },
  { key: "status", label: "Status" },
] as const
type ColumnKey = (typeof COLUMNS)[number]["key"]
const COLUMNS_KEY = "office_tx_hidden_columns"

export default function AdminTransactionsPage() {
  const { transactions: latest, pending, data: adminData } = useTransactions()
  const holds = useTransferHolds()
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all")
  const [currencyFilter, setCurrencyFilter] = useState("all")
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [hidden, setHidden] = useState<ColumnKey[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(COLUMNS_KEY) || "[]")
      if (Array.isArray(saved)) setHidden(saved)
    } catch {
      /* ignore */
    }
  }, [])
  const toggleColumn = (key: ColumnKey) => {
    const next = hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key]
    setHidden(next)
    try {
      localStorage.setItem(COLUMNS_KEY, JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }
  const show = (key: ColumnKey) => !hidden.includes(key)

  // A held transfer older than the shared list still shows, so "On hold" is complete.
  const listed = new Set(latest.map((tx) => tx.transaction_id))
  const older = holds.transactions.filter((tx) => !listed.has(tx.transaction_id)).map(mapSendTransaction)
  const transactions = older.length ? [...latest, ...older] : latest
  const openRecord = transactions.find((tx) => tx.id === selectedId) ?? null
  const transaction = useLastValue(openRecord)
  const timer = useTimerText(transaction)

  if (pending) {
    return (
      <OfficeDashboardLayout>
        <OfficeTransactionsSkeleton />
      </OfficeDashboardLayout>
    )
  }

  const filteredTransactions = transactions.filter((transaction) => {
    const q = searchTerm.toLowerCase()
    const hubTitle =
      transaction.type === "hub" && transaction.hub_snapshot && typeof transaction.hub_snapshot.productTitle === "string"
        ? String(transaction.hub_snapshot.productTitle).toLowerCase()
        : ""
    const matchesSearch =
      searchTerm === "" ||
      transaction.transaction_id?.toLowerCase().includes(q) ||
      transaction.user?.email?.toLowerCase().includes(q) ||
      hubTitle.includes(q) ||
      (transaction.type === "referral_payout" &&
        transaction.recipient?.full_name?.toLowerCase().includes(q)) ||
      ((transaction.type === "send" || transaction.type === "hub") &&
        (transaction.delivery_address_line?.toLowerCase()?.includes(q) ||
          transaction.delivery_phone?.toLowerCase()?.includes(q)))

    const matchesStatus = statusFilter === "all" || (statusFilter === "on_hold" ? !!holds.open(transaction.transaction_id) : transaction.status === statusFilter)
    const line = officeServiceLine(transaction)
    const lineIsHubFood = transaction.type === "hub" && line.kind === "hub" && line.line === "food"
    const lineIsHubMart = transaction.type === "hub" && line.kind === "hub" && line.line === "mart"

    const matchesType =
      typeFilter === "all" ||
      (typeFilter === "referral_payout" && transaction.type === "referral_payout") ||
      (typeFilter === "send" && transaction.type === "send") ||
      (typeFilter === "hub" && transaction.type === "hub") ||
      (typeFilter === "food" && lineIsHubFood) ||
      (typeFilter === "mart" && lineIsHubMart)

    const matchesCurrency =
      currencyFilter === "all" ||
      ((transaction.type === "send" || transaction.type === "hub") &&
        (transaction.send_currency === currencyFilter || transaction.receive_currency === currencyFilter)) ||
      (transaction.type === "referral_payout" &&
        (transaction.send_currency === currencyFilter || transaction.recipient?.currency === currencyFilter))

    const day = new Date(transaction.created_at).toLocaleDateString("en-CA")
    const matchesDate = (!fromDate || day >= fromDate) && (!toDate || day <= toDate)

    return matchesSearch && matchesStatus && matchesType && matchesCurrency && matchesDate
  })

  const handleExport = () => {
    const csvContent = [
      ["Transaction ID", "Date", "User", "From", "To", "Total to paid (send)", "Receive Amount", "Status", "Recipient"].join(
        ",",
      ),
      ...filteredTransactions.map((tx: any) =>
        [
          tx.transaction_id,
          formatTimestamp(tx.created_at, "en-US"),
          `${tx.user?.first_name} ${tx.user?.last_name}`,
          tx.send_currency,
          tx.receive_currency,
          officeTotalToPaidSendAmount(tx),
          tx.receive_amount,
          tx.status,
          tx.recipient?.full_name || "",
        ].join(","),
      ),
    ].join("\n")

    const blob = new Blob([csvContent], { type: "text/csv" })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "transactions.csv"
    a.click()
  }

  const selectCount = [typeFilter, statusFilter, currencyFilter].filter((v) => v !== "all").length + (fromDate ? 1 : 0) + (toDate ? 1 : 0)
  const filtersActive = !!searchTerm || selectCount > 0
  const clearFilters = () => {
    setSearchTerm("")
    setStatusFilter("all")
    setCurrencyFilter("all")
    setTypeFilter("all")
    setFromDate("")
    setToDate("")
  }

  const chip: ChipKey | null =
    statusFilter === "failed" && typeFilter === "all" ? "failed"
    : statusFilter === "on_hold" && typeFilter === "all" ? "on_hold"
    : statusFilter === "all" && (typeFilter === "all" || typeFilter === "send" || typeFilter === "hub" || typeFilter === "referral_payout") ? typeFilter
    : null
  const pickChip = (c: ChipKey) => {
    const status = c === "failed" || c === "on_hold"
    setStatusFilter(status ? c : "all")
    setTypeFilter(status ? "all" : c)
  }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-4">
        <PageHeader
          title={t("Transactions")}
          actions={
            <Button onClick={handleExport} variant="outline" disabled={filteredTransactions.length === 0}>
              <Download className="size-4" aria-hidden />
              {t("Export CSV")}
            </Button>
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Chips
            label={t("Quick filters")}
            value={chip}
            onChange={pickChip}
            items={[
              { value: "all", label: t("All") },
              { value: "send", label: t("Transfers") },
              { value: "hub", label: t("Orders") },
              { value: "referral_payout", label: t("Referrals") },
              { value: "failed", label: t("Failed") },
              ...(holds.available ? [{ value: "on_hold" as const, label: t("On hold") }] : []),
            ]}
          />
          <div className="flex w-full flex-wrap items-center gap-2 xl:w-auto">
            <div className="relative min-w-0 flex-1 basis-64">
              <label htmlFor="tx-search" className="sr-only">{t("Search")}</label>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                id="tx-search"
                placeholder={t("Transaction ID, email, recipient or Hub order")}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-10"
              />
              {searchTerm && (
                <button
                  type="button"
                  aria-label={t("Clear search")}
                  onClick={() => setSearchTerm("")}
                  className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="size-4" aria-hidden />
                </button>
              )}
            </div>
            <SavedViews
              name="transactions"
              current={{ searchTerm, statusFilter, typeFilter, currencyFilter, fromDate, toDate }}
              onApply={(v) => { setSearchTerm(v.searchTerm); setStatusFilter(v.statusFilter); setTypeFilter(v.typeFilter); setCurrencyFilter(v.currencyFilter); setFromDate(v.fromDate); setToDate(v.toDate) }}
            />
            <Button variant="outline" aria-expanded={filtersOpen} aria-controls="tx-filters" onClick={() => setFiltersOpen((o) => !o)}>
              <ListFilter className="size-4" aria-hidden />
              {selectCount ? t("Filters ({n})", { n: selectCount }) : t("Filters")}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <Columns3 className="size-4" aria-hidden />
                  {t("Columns")}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {COLUMNS.map((c) => (
                  <DropdownMenuCheckboxItem key={c.key} checked={show(c.key)} onCheckedChange={() => toggleColumn(c.key)} onSelect={(e) => e.preventDefault()}>
                    {t(c.label)}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            {filtersActive && (
              <Button variant="ghost" onClick={clearFilters}>
                {t("Clear")}
              </Button>
            )}
          </div>
        </div>

        {filtersOpen && (
          <div id="tx-filters" className="flex flex-wrap items-end gap-x-4 gap-y-3 rounded-2xl border bg-card p-4">
            <div className="space-y-1.5">
              <label htmlFor="tx-type" className="block text-xs text-muted-foreground">{t("Type")}</label>
              <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as typeof typeFilter)}>
                <SelectTrigger id="tx-type" className="w-[170px]">
                  <SelectValue placeholder={t("Type")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("All types")}</SelectItem>
                  <SelectItem value="send">{t("Send money")}</SelectItem>
                  <SelectItem value="hub">{t("Hub (all)")}</SelectItem>
                  <SelectItem value="food">{t("Food")}</SelectItem>
                  <SelectItem value="mart">{t("Mart")}</SelectItem>
                  <SelectItem value="referral_payout">{t("Referral")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="tx-status" className="block text-xs text-muted-foreground">{t("Status")}</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger id="tx-status" className="w-[170px]">
                  <SelectValue placeholder={t("Status")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("All statuses")}</SelectItem>
                  <SelectItem value="pending">{t("Pending")}</SelectItem>
                  <SelectItem value="processing">{t("Processing")}</SelectItem>
                  <SelectItem value="completed">{t("Completed")}</SelectItem>
                  <SelectItem value="confirmed">{t("Confirmed")}</SelectItem>
                  <SelectItem value="converting">{t("Converting")}</SelectItem>
                  <SelectItem value="converted">{t("Converted##status")}</SelectItem>
                  <SelectItem value="deposited">{t("Deposited")}</SelectItem>
                  <SelectItem value="failed">{t("Failed")}</SelectItem>
                  <SelectItem value="cancelled">{t("Cancelled")}</SelectItem>
                  <SelectItem value="refunded">{t("Refunded")}</SelectItem>
                  {holds.available ? <SelectItem value="on_hold">{t("On hold")}</SelectItem> : null}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="tx-currency" className="block text-xs text-muted-foreground">{t("Currency")}</label>
              <Select value={currencyFilter} onValueChange={setCurrencyFilter}>
                <SelectTrigger id="tx-currency" className="w-[150px]">
                  <SelectValue placeholder={t("Currency")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("All currencies")}</SelectItem>
                  {adminData?.currencies?.map((currency: any) => (
                    <SelectItem key={currency.code} value={currency.code}>
                      {currency.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          <div className="space-y-1.5">
            <label htmlFor="tx-from" className="block text-xs text-muted-foreground">{t("From")}</label>
            <Input id="tx-from" type="date" value={fromDate} max={toDate || undefined} onChange={(e) => setFromDate(e.target.value)} className="w-[170px]" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="tx-to" className="block text-xs text-muted-foreground">{t("To")}</label>
            <Input id="tx-to" type="date" value={toDate} min={fromDate || undefined} onChange={(e) => setToDate(e.target.value)} className="w-[170px]" />
          </div>
          </div>
        )}

        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Reference")}</TableHead>
                {COLUMNS.filter((c) => show(c.key)).map((c) => (
                  <TableHead key={c.key} className={c.key === "amount" ? "text-right" : undefined}>{t(c.label)}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTransactions.map((tx) => {
                const customer = `${tx.user?.first_name ?? ""} ${tx.user?.last_name ?? ""}`.trim()
                return (
                  <RecordRow key={tx.id} onOpen={() => setSelectedId(tx.id)}>
                    <TableCell className="font-mono text-sm">{tx.transaction_id}</TableCell>
                    {show("date") ? <TableCell className="whitespace-nowrap text-muted-foreground">{formatTimestamp(tx.created_at)}</TableCell> : null}
                    {show("customer") ? <TableCell className="max-w-[200px] min-w-0 break-words font-medium" title={tx.user?.email}>{customer || tx.user?.email || "—"}</TableCell> : null}
                    {show("amount") ? <TableCell className="whitespace-nowrap text-right tabular-nums">{formatCurrency(officeTotalToPaidSendAmount(tx), tx.send_currency || "")}</TableCell> : null}
                    {show("route") ? <TableCell className="whitespace-nowrap">{routeText(tx)}</TableCell> : null}
                    {show("provider") ? <TableCell className="whitespace-nowrap">{providerName(tx)}</TableCell> : null}
                    {show("status") ? <TableCell><span className="flex flex-wrap gap-1">{getStatusBadge(tx.status)}{holds.open(tx.transaction_id) ? <OnHoldBadge /> : null}</span>{getGatewayFlag(tx)}</TableCell> : null}
                  </RecordRow>
                )
              })}
            </TableBody>
          </Table>

          {filteredTransactions.length === 0 && (
            <EmptyState
              icon={Receipt}
              title={filtersActive ? t("No transactions match") : t("No transactions yet")}
              hint={filtersActive ? t("Try other filters or clear them.") : t("Transactions appear here as customers pay.")}
              action={filtersActive ? <Button variant="outline" onClick={clearFilters}>{t("Clear filters")}</Button> : undefined}
            />
          )}
          <div className="border-t px-4 py-3 text-sm text-muted-foreground" aria-live="polite">
            {filtersActive
              ? tn(filteredTransactions.length, "{n} transaction of {total}", "{n} transactions of {total}", { n: filteredTransactions.length, total: transactions.length })
              : tn(filteredTransactions.length, "{n} transaction", "{n} transactions", { n: filteredTransactions.length })}
          </div>
        </Card>
      </div>

      <Sheet
        open={!!openRecord}
        onOpenChange={(o) => { if (!o) setSelectedId(null) }}
        title={<span className="font-mono">{transaction?.transaction_id}</span>}
        description={transaction ? summaryLine(transaction) : undefined}
        footer={transaction && (
          <Button asChild variant="outline" size="lg" className="w-full">
            <Link href={`/transactions/${encodeURIComponent(transaction.transaction_id)}`}>
              {transaction.type === "send" ? t("Open full transfer") : transaction.type === "hub" ? t("Open full order") : t("Open full payout")}
            </Link>
          </Button>
        )}
      >
        {transaction && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {getStatusBadge(transaction.status)}
              {holds.open(transaction.transaction_id) ? <OnHoldBadge /> : null}
              {getGatewayFlag(transaction)}
              {timer ? (
                <span className="flex items-center gap-1 text-sm text-warning-text">
                  <Clock className="size-4" aria-hidden />
                  <span className="font-mono">{timer}</span>
                </span>
              ) : null}
            </div>
            {holds.open(transaction.transaction_id) ? <HoldNotice hold={holds.open(transaction.transaction_id)!} /> : null}
            <Rows>
              <Row label={t("Pay in")}>{formatCurrency(officeTotalToPaidSendAmount(transaction), transaction.send_currency || "")}</Row>
              <Row label={transaction.type === "hub" ? t("Order") : t("Payout")}>{payout(transaction)}</Row>
              <Row label={t("Rate")}>{rateText(transaction)}</Row>
              <Row label={t("Provider ref")}><span className="break-all font-mono text-sm">{transaction.gateway_payment_id || "—"}</span></Row>
              <Row label={t("Type")}>{officeServiceBadgeLabel(transaction)}</Row>
            </Rows>
            <Timeline steps={transactionSteps(transaction)} />
          </div>
        )}
      </Sheet>
    </OfficeDashboardLayout>
  )
}

function summaryLine(tx: CombinedTransaction): string {
  const customer = `${tx.user?.first_name ?? ""} ${tx.user?.last_name ?? ""}`.trim() || tx.user?.email || t("Customer")
  const r = tx.recipient
  if (!r?.full_name) return customer
  const last4 = (r.account_number || r.iban || "").slice(-4)
  return [`${customer} → ${r.full_name}`, r.bank_name, last4 ? `···${last4}` : null].filter(Boolean).join(" · ")
}
