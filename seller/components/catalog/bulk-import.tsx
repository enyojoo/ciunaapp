"use client"
import * as React from "react"
import Link from "next/link"
import { AlertCircle, Check, Download, Upload } from "@ciuna/ui-web"
import { Banner, Button, ProgressBar, StatusBadge, useToast } from "@ciuna/ui-web"
import { api, ApiError } from "@/lib/api"
import { invalidate } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { MAX_IMPORT_ROWS, mapImportRows, parseCsv, templateCsv, toCsv, type ParsedImport } from "./csv"
import { categoriesFor, PRODUCTS_KEY } from "./shared"

interface Failure { line: number; title: string; reason: string }

export function BulkImport() {
  const { t } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const { merchant } = useSeller()
  const fileRef = React.useRef<HTMLInputElement>(null)
  const [parsed, setParsed] = React.useState<ParsedImport | null>(null)
  const [fileName, setFileName] = React.useState("")
  const [readError, setReadError] = React.useState<string | null>(null)
  const [running, setRunning] = React.useState(false)
  const [done, setDone] = React.useState(0)
  const [created, setCreated] = React.useState(0)
  const [failures, setFailures] = React.useState<Failure[]>([])
  const [finished, setFinished] = React.useState(false)

  const currency = merchant?.default_currency ?? "USD"
  const categories = merchant?.service_line ? categoriesFor(merchant.service_line) : null
  const valid = parsed?.rows.filter((r) => r.payload) ?? []

  function downloadTemplate() {
    const blob = new Blob(["﻿" + templateCsv(currency, merchant?.service_line ?? null)], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "ciuna-products-template.csv"
    a.click()
    URL.revokeObjectURL(url)
  }

  /** The rows that need a fix, with the reasons, as a CSV to correct and upload again. */
  function downloadErrors() {
    if (!parsed) return
    const bad = parsed.rows.filter((r) => r.errors.length)
    const rows = [["row", "title", "problem"], ...bad.map((r) => [String(r.line), r.payload?.title ?? r.raw[0] ?? "", r.errors.map((c) => t(`errors.${c}`)).join(" ")])]
    const blob = new Blob(["﻿" + toCsv(rows)], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "ciuna-products-errors.csv"
    a.click()
    URL.revokeObjectURL(url)
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    setReadError(null)
    setFinished(false)
    setFailures([])
    setCreated(0)
    setDone(0)
    try {
      if (file.size > 2_000_000) throw new Error("big")
      const res = mapImportRows(parseCsv(await file.text()), { defaultCurrency: currency, categories })
      setFileName(file.name)
      setParsed(res)
      if (res.missingColumns.length || res.rows.length === 0) setReadError(t("catalog.import.badFile"))
    } catch {
      setParsed(null)
      setReadError(t("catalog.import.badFile"))
    } finally {
      if (fileRef.current) fileRef.current.value = ""
    }
  }

  async function run() {
    const queue = valid.slice()
    if (!queue.length) return
    setRunning(true)
    setFinished(false)
    setDone(0)
    setCreated(0)
    setFailures([])
    let next = 0
    const worker = async () => {
      while (next < queue.length) {
        const row = queue[next++]
        try {
          await api("/api/merchant/products", { method: "POST", json: row.payload })
          setCreated((c) => c + 1)
        } catch (e) {
          const reason = errText(e instanceof ApiError ? e.code : undefined)
          setFailures((f) => [...f, { line: row.line, title: row.payload?.title ?? "", reason }])
        } finally {
          setDone((d) => d + 1)
        }
      }
    }
    await Promise.all([worker(), worker(), worker()])
    invalidate(PRODUCTS_KEY)
    setRunning(false)
    setFinished(true)
    toast.show(t("catalog.import.finished"))
  }

  function reset() {
    setParsed(null)
    setFinished(false)
    setFailures([])
    setReadError(null)
  }

  const pct = valid.length ? Math.round((done / valid.length) * 100) : 0
  const headers = [t("catalog.import.col.row"), t("catalog.field.title"), t("catalog.field.category"), t("catalog.field.listPrice"), t("catalog.field.salePrice"), t("catalog.field.currency"), t("catalog.field.stock"), t("catalog.section.fulfilment"), t("catalog.import.col.status")]

  const invalid = parsed ? parsed.rows.length - valid.length : 0
  const firstBad = parsed?.rows.find((r) => r.errors.length)
  const plate = "overflow-hidden rounded-[20px] bg-white"
  const groupTitle = "px-4 pb-2 text-xs font-semibold uppercase tracking-[.04em] text-ink-2"
  const well = "flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-plate-quiet [&_svg]:size-5"

  return (
    <div className="space-y-4 pb-2">
      {/* The drop tile: the file name and how many rows were read once chosen. */}
      <button type="button" disabled={running} onClick={() => fileRef.current?.click()} aria-label={t("catalog.import.choose")} className="flex w-full flex-col items-center justify-center gap-1.5 rounded-[14px] border-[1.5px] border-dashed border-input-edge bg-plate-quiet p-5 text-ink-2 outline-none hover:bg-neutral-surface focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50">
        <Upload className="size-[26px] text-subtle" aria-hidden />
        <span className="text-base font-semibold leading-[22px] text-ink">{parsed && !readError ? fileName : t("catalog.import.choose")}</span>
        <span className="text-[13px] font-medium leading-[18px]">{parsed && !readError ? t("catalog.import.rowsRead", { n: parsed.total }) : t("catalog.import.fileHint")}</span>
      </button>
      <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" tabIndex={-1} aria-label={t("catalog.import.choose")} onChange={(e) => void onFile(e.target.files?.[0])} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button type="button" variant="quiet" size="sm" onClick={downloadTemplate}><Download />{t("catalog.import.template")}</Button>
        <p className="text-[13px] font-medium leading-[18px] text-ink-2">{t("catalog.import.step1Hint", { max: MAX_IMPORT_ROWS })}</p>
      </div>

      {readError ? <Banner tone="destructive" title={readError} /> : null}

      {parsed && !readError ? (
        <>
          {parsed.tooMany ? <Banner tone="warning" title={t("catalog.import.tooMany", { max: MAX_IMPORT_ROWS, total: parsed.total })} /> : null}
          {categories === null ? <Banner tone="neutral" title={t("catalog.import.lineUnknown")} /> : null}

          <section>
            <h2 className={groupTitle}>{t("catalog.import.dryRun")}</h2>
            <ul className={plate}>
              <li className="flex min-h-14 items-center gap-3 px-4 py-2.5">
                <span className={well}><Check aria-hidden /></span>
                <p className="min-w-0 flex-1 text-base font-semibold leading-[22px] text-ink">{t("catalog.import.readyToCreate", { n: valid.length })}</p>
              </li>
              {invalid > 0 ? (
                <li className="relative flex min-h-14 items-center gap-3 border-t border-hairline px-4 py-2.5">
                  <span className={well}><AlertCircle aria-hidden /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-semibold leading-[22px] text-ink">{t("catalog.import.needFix", { n: invalid })}</p>
                    {firstBad ? <p className="text-[13px] font-medium leading-[18px] text-ink-2">{t("catalog.import.rowError", { line: firstBad.line, reason: t(`errors.${firstBad.errors[0]}`) })}</p> : null}
                  </div>
                  <StatusBadge status="failed" label={t("catalog.import.failed")} />
                </li>
              ) : null}
            </ul>
          </section>

          <p className="text-[13px] font-medium leading-[18px] text-ink-2">{t("catalog.import.draftHint")}</p>

          <section>
            <h2 className={groupTitle}>{t("catalog.import.step2")}</h2>
            <ul className="space-y-2 md:hidden">
              {parsed.rows.map((r) => {
                const p = r.payload
                const get = (i: number) => r.raw[i] ?? ""
                const ok = r.errors.length === 0
                return (
                  <li key={r.line} className="rounded-[20px] bg-white p-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0"><p className="text-xs text-ink-2">{t("catalog.import.col.row")} {r.line}</p><p className="font-semibold text-ink">{p?.title ?? get(0)}</p></div>
                      <span className={ok ? "shrink-0 text-sm font-semibold text-success-text" : "shrink-0 text-sm font-semibold text-destructive-text"}>{ok ? t("catalog.import.ready") : t("catalog.import.problem")}</span>
                    </div>
                    <p className="mt-1 text-sm text-ink-2">{[p?.category ?? get(2), p ? `${p.list_price} ${p.fixed_currency}` : get(3), p ? t(`catalog.mode.${p.fulfillment_mode}`) : get(7)].filter(Boolean).join(" · ")}</p>
                    {!ok ? <ul className="mt-1.5 space-y-0.5 text-sm text-destructive-text">{r.errors.map((c) => <li key={c} role="alert">{t(`errors.${c}`)}</li>)}</ul> : null}
                  </li>
                )
              })}
            </ul>
            <div className="hidden overflow-x-auto rounded-[20px] border border-hairline bg-white md:block">
              <table className="w-full min-w-[720px] text-left text-[13px] font-medium leading-[18px]">
                <thead className="bg-background text-xs font-semibold uppercase tracking-[.04em] text-ink-2">
                  <tr>{headers.map((h) => <th key={h} scope="col" className="border-b border-hairline px-3.5 py-2.5">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {parsed.rows.map((r) => {
                    const p = r.payload
                    const get = (i: number) => r.raw[i] ?? ""
                    return (
                      <tr key={r.line} className="border-t border-hairline align-top first:border-t-0">
                        <td className="px-3.5 py-[11px] tabular-nums text-ink-2">{r.line}</td>
                        <td className="px-3.5 py-[11px] text-ink">{p?.title ?? get(0)}</td>
                        <td className="px-3.5 py-[11px]">{p?.category ?? get(2)}</td>
                        <td className="px-3.5 py-[11px] tabular-nums">{p?.list_price ?? get(3)}</td>
                        <td className="px-3.5 py-[11px] tabular-nums">{p ? p.sale_price ?? "" : get(4)}</td>
                        <td className="px-3.5 py-[11px]">{p?.fixed_currency ?? get(5)}</td>
                        <td className="px-3.5 py-[11px] tabular-nums">{p ? p.stock_quantity ?? t("catalog.stock.unlimited") : get(6)}</td>
                        <td className="px-3.5 py-[11px]">{p ? t(`catalog.mode.${p.fulfillment_mode}`) : get(7)}</td>
                        <td className="px-3.5 py-[11px]">
                          {r.errors.length ? (
                            <ul className="space-y-0.5 text-destructive-text">{r.errors.map((c) => <li key={c} role="alert">{t(`errors.${c}`)}</li>)}</ul>
                          ) : (
                            <span className="text-success-text">{t("catalog.import.ready")}</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {running || finished ? (
            <ProgressBar value={done} max={valid.length || 1} label={t("catalog.import.step3")} valueText={`${t("catalog.import.progress", { done, total: valid.length })} · ${pct}%`} />
          ) : null}

          {finished ? (
            <div className="space-y-3">
              <Banner tone={failures.length ? "warning" : "success"} title={t("catalog.import.result", { created, failed: failures.length })}>
                {t("catalog.import.draftNote")}
              </Banner>
              {failures.length ? (
                <ul className="space-y-1 text-sm">
                  {failures.sort((a, b) => a.line - b.line).map((f) => <li key={f.line} className="text-destructive-text">{t("catalog.import.failedRow", { line: f.line, title: f.title, reason: f.reason })}</li>)}
                </ul>
              ) : null}
            </div>
          ) : null}

          {/* Sticky bar: Download errors and Create N, side by side. */}
          <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 -mx-4 bg-white px-4 py-3 shadow-[0_-1px_0_var(--hairline)] md:bottom-4 md:mx-0 md:rounded-[20px] md:border md:border-hairline md:shadow-none">
            <div className="flex gap-3 md:justify-end">
              {finished ? (
                <>
                  <Button type="button" size="lg" variant="secondary" className="flex-1 md:flex-none" onClick={reset}>{t("catalog.import.another")}</Button>
                  <Button asChild size="lg" className="flex-1 md:flex-none"><Link href="/catalog">{t("catalog.import.viewCatalog")}</Link></Button>
                </>
              ) : (
                <>
                  <Button type="button" size="lg" variant="secondary" className="flex-1 md:flex-none" disabled={invalid === 0 || running} onClick={downloadErrors}>{t("catalog.import.downloadErrors")}</Button>
                  <Button type="button" size="lg" className="flex-1 md:flex-none" busy={running} disabled={valid.length === 0} onClick={() => void run()}>{t("catalog.import.create", { n: valid.length })}</Button>
                </>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}
