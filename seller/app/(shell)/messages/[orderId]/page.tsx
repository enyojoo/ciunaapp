"use client"
import * as React from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { format } from "date-fns"
import { ArrowLeft, Briefcase, SearchX } from "@ciuna/ui-web"
import { Banner, Button, EmptyState, LANGUAGE_LABELS, PageHeader, Skeleton, StatusBadge, cn } from "@ciuna/ui-web"
import { api, ApiError } from "@/lib/api"
import { invalidate, useQuery } from "@/lib/query"
import { useErrorText, useT } from "@/lib/i18n"
import { Composer } from "@/components/messages/composer"
import { unreadCustomerId, type ChatMessage, type ThreadResponse } from "@/components/messages/format"
import { dateLocale, fulfilmentKind, itemsLine, STATUS_LABEL_KEY, type SellerOrder } from "@/components/orders/format"
import { useSeller } from "@/lib/session"

export default function ThreadPage() {
  // The permission lock screen is rendered by the messages layout.
  return <Thread />
}

function Thread() {
  const { t, locale } = useT()
  const errText = useErrorText()
  const params = useParams<{ orderId: string }>()
  const orderId = decodeURIComponent(String(params.orderId))
  const { data, error, loading, reload, setData } = useQuery<ThreadResponse>(`messages:thread:${orderId}`, () => api<ThreadResponse>(`/api/merchant/messages/${encodeURIComponent(orderId)}`), { refreshMs: 10_000 })
  const [busy, setBusy] = React.useState(false)
  const [sendError, setSendError] = React.useState<string | null>(null)
  const dl = dateLocale(locale)
  const { merchant } = useSeller()
  // Same key as the order page, so the summary under the name is shared with it.
  const detail = useQuery<{ order: SellerOrder }>(`orders:detail:${orderId}`, () => api<{ order: SellerOrder }>(`/api/merchant/orders/${encodeURIComponent(orderId)}`), { refreshMs: 30_000 })
  const endRef = React.useRef<HTMLDivElement>(null)
  const scrollRef = React.useRef<HTMLDivElement>(null)

  // Mark the customer's messages read when they are on screen (open, new arrivals, and when the tab regains focus via the poll).
  const latest = data ? unreadCustomerId(data.messages) : null
  const marked = React.useRef<number | null>(null)
  React.useEffect(() => {
    if (latest === null || marked.current === latest || document.visibilityState === "hidden") return
    marked.current = latest
    api(`/api/merchant/messages/${encodeURIComponent(orderId)}/read`, { method: "POST" })
      .then(() => { invalidate("messages:list"); setData((d) => (d ? { ...d, messages: d.messages.map((m) => (m.senderKind === "customer" && !m.readAt ? { ...m, readAt: new Date().toISOString() } : m)) } : d)) })
      .catch(() => { marked.current = null })
  }, [latest, orderId, setData])

  const count = data?.messages.length ?? 0
  React.useEffect(() => {
    // Wide screens scroll the conversation pane itself; phones scroll the page.
    const pane = scrollRef.current
    if (pane && window.matchMedia("(min-width: 768px)").matches) pane.scrollTop = pane.scrollHeight
    else endRef.current?.scrollIntoView({ block: "end" })
  }, [count, loading])

  async function send(body: string): Promise<boolean> {
    setBusy(true)
    setSendError(null)
    try {
      const r = await api<{ message: ChatMessage }>(`/api/merchant/messages/${encodeURIComponent(orderId)}`, { method: "POST", json: { body, language: locale } })
      setData((d) => (d ? { ...d, messages: [...d.messages, r.message] } : d))
      invalidate("messages:list")
      return true
    } catch (e) {
      setSendError(errText(e instanceof ApiError ? e.code : undefined))
      if (e instanceof ApiError && e.code === "CHAT_CLOSED") void reload()
      return false
    } finally {
      setBusy(false)
    }
  }

  const back = (
    <Link href="/messages" className="inline-flex min-h-12 items-center lg:hidden gap-1.5 rounded-lg text-sm font-semibold text-ink-2 outline-none hover:text-ink focus-visible:ring-[3px] focus-visible:ring-ring/50">
      <ArrowLeft className="size-4" aria-hidden />
      {t("messages.back")}
    </Link>
  )

  if (loading && !data) return <>{back}<div className="space-y-3" aria-busy="true"><Skeleton className="h-10 w-56" /><Skeleton className="h-16 w-3/4" /><Skeleton className="ml-auto h-16 w-2/3" /></div></>
  if (!data) {
    return (
      <>
        {back}
        {error?.code === "ORDER_NOT_FOUND" ? <EmptyState icon={<SearchX />} title={errText("ORDER_NOT_FOUND")} /> : <Banner tone="destructive" title={errText(error?.code)} action={<Button size="sm" variant="secondary" onClick={() => void reload()}>{t("action.retry")}</Button>} />}
      </>
    )
  }

  const { order, messages, closed, available } = data
  const expert = merchant?.type === "expert"
  const full = detail.data?.order
  const kind = full ? fulfilmentKind(full.fulfillmentMode) : null
  const summary = full
    ? [expert ? full.title : itemsLine(full.items, t), kind === "pickup" ? t("orders.mode.pickup") : kind === "delivery" || kind === "deliveryRequest" ? t("orders.mode.delivery") : null].filter(Boolean).join(" · ")
    : ""
  let lastDay = ""
  return (
    <div className="pb-[17rem] md:flex md:h-full md:flex-col md:pb-0" key={orderId}>
      <div className="md:hidden"><PageHeader back={back} title={order.customerName ?? t("messages.customer")} /></div>
      <div className="mb-3 hidden shrink-0 items-center gap-3 md:flex">
        {back}
        <h2 className="min-w-0 truncate text-xl font-bold tracking-tight text-ink">{order.customerName ?? t("messages.customer")}</h2>
      </div>
      {/* The order or booking this chat is about stays pinned under the name. */}
      <Link href={`/${expert ? "bookings" : "orders"}/${encodeURIComponent(order.id)}`} className="mb-3 flex min-h-14 shrink-0 items-center gap-3 rounded-2xl bg-white px-4 py-2.5 outline-none transition-colors hover:bg-plate-quiet/60 focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <Briefcase className="size-[18px] flex-none" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold leading-5">{t(expert ? "messages.context.booking" : "messages.context.order", { id: order.publicId })}</span>
          <span className="block truncate text-[13px] font-medium leading-[18px] text-ink-2">{summary || t(expert ? "messages.viewBooking" : "messages.viewOrder")}</span>
        </span>
        <StatusBadge status={order.status} label={t(STATUS_LABEL_KEY[order.status])} />
      </Link>
      {error ? <div className="mb-3"><Banner tone="warning" title={errText(error.code)} action={<Button size="sm" variant="secondary" onClick={() => void reload()}>{t("action.retry")}</Button>} /></div> : null}
      {closed ? <div className="mb-3"><Banner tone="neutral" title={t(available ? "messages.closed.title" : "messages.unavailable.title")}>{t(available ? "messages.closed.body" : "messages.unavailable.body")}</Banner></div> : null}

      <div ref={scrollRef} className="relative md:min-h-0 md:flex-1 md:overflow-y-auto md:pr-1">
      <ol className="mb-4 flex flex-col gap-2 md:mb-0 md:min-h-full md:justify-end" aria-label={t("messages.history")} aria-live="polite">
        {messages.length === 0 ? <li className="py-10 text-center text-sm text-ink-2">{t("messages.thread.empty")}</li> : null}
        {messages.map((m) => {
          const mine = m.senderKind === "merchant"
          const day = format(new Date(m.createdAt), "PP", { locale: dl })
          const showDay = day !== lastDay
          lastDay = day
          const lang = !mine && m.language ? LANGUAGE_LABELS[m.language] ?? m.language : null
          return (
            <React.Fragment key={m.id}>
              {showDay ? <li className="py-2 text-center text-xs font-semibold text-ink-2" aria-hidden>{day}</li> : null}
              <li className={cn("max-w-[78%] rounded-[18px] px-3.5 py-2.5 text-[15px] leading-[21px]", mine ? "self-end rounded-br-md bg-ink text-white" : "self-start rounded-bl-md bg-white text-ink")}>
                <p className="sr-only">{t(mine ? "messages.you" : "messages.customer")}</p>
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <small className="mt-0.5 block text-[11px] opacity-65">
                  <time dateTime={m.createdAt}>{format(new Date(m.createdAt), "p", { locale: dl })}</time>
                  {lang ? ` · ${lang}` : ""}
                  {mine && m.readAt ? ` · ${t("messages.seen")}` : ""}
                </small>
              </li>
            </React.Fragment>
          )
        })}
      </ol>
      <div ref={endRef} />
      </div>
      <div className="md:shrink-0 md:pt-3"><Composer busy={busy} disabled={closed} error={sendError} onSend={send} /></div>
    </div>
  )
}
