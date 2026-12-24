"use client"
import * as React from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { format } from "date-fns"
import { ArrowLeft, Briefcase, ChevronDown, SearchX } from "@ciuna/ui-web"
import { Banner, Button, EmptyState, LANGUAGE_LABELS, PageHeader, Skeleton, StatusBadge, cn } from "@ciuna/ui-web"
import { api, ApiError } from "@/lib/api"
import { invalidate, useQuery } from "@/lib/query"
import { useErrorText, useT } from "@/lib/i18n"
import { Composer } from "@/components/messages/composer"
import { SavedRepliesPanel } from "@/components/messages/saved-replies"
import { quickRepliesFor, unreadCustomerId, type ChatMessage, type SavedReply, type ThreadResponse } from "@/components/messages/format"
import { OrderActions } from "@/components/orders/order-actions"
import { Avatar } from "@/components/expert/ds"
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
  // Messages being sent or that failed: they show in the conversation at once and are retried from there.
  const [outbox, setOutbox] = React.useState<Array<{ key: number; body: string; failed: boolean; at: string }>>([])
  const [atBottom, setAtBottom] = React.useState(true)
  const [fresh, setFresh] = React.useState(0)
  const firstUnread = React.useRef<number | null | undefined>(undefined)
  const dl = dateLocale(locale)
  const { merchant } = useSeller()
  // Same key as the order page, so the summary under the name is shared with it.
  const detail = useQuery<{ order: SellerOrder }>(`orders:detail:${orderId}`, () => api<{ order: SellerOrder }>(`/api/merchant/orders/${encodeURIComponent(orderId)}`), { refreshMs: 30_000 })
  const replies = useQuery<{ available: boolean; replies: SavedReply[] }>("messages:replies", () => api("/api/merchant/saved-replies"))
  const [managing, setManaging] = React.useState(false)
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

  // Where the "New messages" divider goes: the first customer message that was unread when the conversation opened.
  if (data && firstUnread.current === undefined) firstUnread.current = data.messages.find((m) => m.senderKind === "customer" && !m.readAt)?.id ?? null

  const count = (data?.messages.length ?? 0) + outbox.length
  const prevCount = React.useRef(0)
  const lastMine = outbox.length > 0 || data?.messages[data.messages.length - 1]?.senderKind === "merchant"
  React.useEffect(() => {
    const grew = count - prevCount.current
    const first = prevCount.current === 0
    prevCount.current = count
    const pane = scrollRef.current
    if (first || atBottom || lastMine) {
      if (pane) pane.scrollTop = pane.scrollHeight
      setFresh(0)
    } else if (grew > 0) setFresh((n) => n + grew)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, loading])
  const jump = () => { const pane = scrollRef.current; if (pane) pane.scrollTo({ top: pane.scrollHeight, behavior: "smooth" }); setFresh(0) }
  const onScroll = () => {
    const pane = scrollRef.current
    if (!pane) return
    const near = pane.scrollHeight - pane.scrollTop - pane.clientHeight < 80
    setAtBottom(near)
    if (near) setFresh(0)
  }

  async function deliver(key: number, body: string) {
    setOutbox((o) => o.map((m) => (m.key === key ? { ...m, failed: false } : m)))
    try {
      const r = await api<{ message: ChatMessage }>(`/api/merchant/messages/${encodeURIComponent(orderId)}`, { method: "POST", json: { body, language: locale } })
      setData((d) => (d ? { ...d, messages: [...d.messages, r.message] } : d))
      setOutbox((o) => o.filter((m) => m.key !== key))
      invalidate("messages:list")
    } catch (e) {
      setOutbox((o) => o.map((m) => (m.key === key ? { ...m, failed: true } : m)))
      if (e instanceof ApiError && e.code === "CHAT_CLOSED") void reload()
    }
  }
  function send(body: string) {
    const key = Date.now() + Math.random()
    setOutbox((o) => [...o, { key, body, failed: false, at: new Date().toISOString() }])
    void deliver(key, body)
  }

  const back = (
    <Link href="/messages" className="inline-flex min-h-12 items-center md:hidden gap-1.5 rounded-lg text-sm font-semibold text-ink-2 outline-none hover:text-ink focus-visible:ring-[3px] focus-visible:ring-ring/50">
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
  const name = order.customerName ?? t("messages.customer")
  const orderHref = `/${expert ? "bookings" : "orders"}/${encodeURIComponent(order.id)}`
  const quick = quickRepliesFor(full?.status ?? order.status, full?.fulfillmentMode)

  // Replies are inserted in the language the customer last wrote in (their app sends it with each message).
  const customerLanguage = [...messages].reverse().find((m) => m.senderKind === "customer")?.language?.split("-")[0] ?? merchant?.default_language ?? "en"
  // One list of what to draw: server messages, then the ones still being sent. A new group starts when the sender, the day or a 5-minute gap changes.
  type Item = { id: string; mine: boolean; body: string; at: string; language?: string; readAt?: string | null; photos?: { id: string; url: string }[]; out?: { key: number; failed: boolean } }
  const items: Item[] = [
    ...messages.map((m) => ({ id: String(m.id), mine: m.senderKind === "merchant", body: m.body, at: m.createdAt, language: m.language, readAt: m.readAt, photos: m.photos })),
    ...outbox.map((m) => ({ id: `out-${m.key}`, mine: true, body: m.body, at: m.at, out: { key: m.key, failed: m.failed } })),
  ]
  const dayOf = (iso: string) => format(new Date(iso), "PP", { locale: dl })
  const gapped = (a: Item, b: Item) => a.mine !== b.mine || dayOf(a.at) !== dayOf(b.at) || Date.parse(b.at) - Date.parse(a.at) > 5 * 60_000
  return (
    <div className="flex flex-col max-md:fixed max-md:inset-0 max-md:z-[45] max-md:bg-background md:h-full md:rounded-[20px] md:bg-white md:p-4" key={orderId}>
      {/* Phone: a full-screen chat, like a messaging app. Back, who it is, the order; the conversation scrolls; the reply box stays put. */}
      <header className="flex shrink-0 items-center gap-1 border-b border-hairline bg-white px-1.5 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] md:hidden">
        <Link href="/messages" aria-label={t("messages.back")} className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink outline-none hover:bg-plate-quiet focus-visible:ring-[3px] focus-visible:ring-ring/50"><ArrowLeft className="size-5" aria-hidden /></Link>
        <Avatar name={name} size={36} />
        <div className="ml-1.5 min-w-0 flex-1">
          <p className="min-w-0 break-words text-base font-bold leading-5 text-ink">{name}</p>
          <p className="min-w-0 break-words text-xs font-medium text-ink-2">{t(expert ? "messages.context.booking" : "messages.context.order", { id: order.publicId })}</p>
        </div>
        <StatusBadge status={order.status} label={t(STATUS_LABEL_KEY[order.status])} />
        <Link href={orderHref} className="ml-1 shrink-0 rounded-full px-3 py-2 text-sm font-semibold text-primary-text outline-none hover:bg-plate-quiet focus-visible:ring-[3px] focus-visible:ring-ring/50">{t(expert ? "messages.openBooking" : "messages.openOrder")}</Link>
      </header>
      <div className="mb-3 hidden shrink-0 items-center gap-3 md:flex">
        <Avatar name={name} size={40} />
        <h2 className="min-w-0 flex-1 break-words text-xl font-bold tracking-tight text-ink">{name}</h2>
        {full ? <div className="hidden lg:block"><OrderActions order={full} layout="header" onDone={(o) => detail.setData({ order: o })} /></div> : null}
      </div>
      {/* The order or booking this chat is about stays pinned under the name. */}
      <Link href={orderHref} className="mb-3 hidden min-h-14 shrink-0 items-center gap-3 rounded-2xl bg-white md:flex px-4 py-2.5 outline-none transition-colors hover:bg-plate-quiet/60 md:bg-plate-quiet md:hover:bg-neutral-surface focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <Briefcase className="size-[18px] flex-none" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block min-w-0 break-words text-sm font-semibold leading-5">{t(expert ? "messages.context.booking" : "messages.context.order", { id: order.publicId })}</span>
          <span className="block min-w-0 break-words text-[13px] font-medium leading-[18px] text-ink-2">{summary || t(expert ? "messages.viewBooking" : "messages.viewOrder")}</span>
        </span>
        <StatusBadge status={order.status} label={t(STATUS_LABEL_KEY[order.status])} />
        <span className="hidden text-sm font-semibold text-primary-text sm:inline">{t(expert ? "messages.openBooking" : "messages.openOrder")}</span>
      </Link>
      {error ? <div className="mx-3 mb-3 mt-2 md:mx-0 md:mt-0"><Banner tone="warning" title={errText(error.code)} action={<Button size="sm" variant="secondary" onClick={() => void reload()}>{t("action.retry")}</Button>} /></div> : null}
      {closed ? <div className="mx-3 mb-3 mt-2 md:mx-0 md:mt-0"><Banner tone="neutral" title={t(available ? "messages.closed.title" : "messages.unavailable.title")}>{t(available ? "messages.closed.body" : "messages.unavailable.body")}</Banner></div> : null}

      <div className="relative flex min-h-0 flex-1 flex-col">
        <div ref={scrollRef} onScroll={onScroll} className="relative min-h-0 flex-1 overflow-y-auto px-3 pb-2 md:px-0 md:pb-0 md:pr-1">
          <ol className="flex min-h-full flex-col justify-end" aria-label={t("messages.history")} aria-live="polite">
            {items.length === 0 ? <li className="py-10 text-center text-sm text-ink-2">{t("messages.thread.empty")}</li> : null}
            {items.map((m, i) => {
              const prev = items[i - 1]
              const next = items[i + 1]
              const startsGroup = !prev || gapped(prev, m)
              const endsGroup = !next || gapped(m, next)
              const newDay = !prev || dayOf(prev.at) !== dayOf(m.at)
              const lang = !m.mine && m.language ? LANGUAGE_LABELS[m.language] ?? m.language : null
              return (
                <React.Fragment key={m.id}>
                  {newDay ? <li className="sticky top-1 z-10 my-2 self-center rounded-full bg-background/90 px-3 py-1 md:bg-white/90 text-xs font-semibold text-ink-2 backdrop-blur" aria-hidden>{dayOf(m.at)}</li> : null}
                  {firstUnread.current !== null && String(firstUnread.current) === m.id ? (
                    <li className="my-2 flex items-center gap-3 text-xs font-bold text-primary-text" role="separator"><span className="h-px flex-1 bg-primary/30" />{t("messages.newDivider")}<span className="h-px flex-1 bg-primary/30" /></li>
                  ) : null}
                  <li className={cn("max-w-[78%] px-3.5 py-2.5 text-[15px] leading-[21px] rounded-[18px]", startsGroup ? "mt-2" : "mt-0.5", m.mine ? "self-end bg-ink text-white" : "self-start bg-white text-ink md:bg-plate-quiet", m.mine ? (endsGroup ? "rounded-br-md" : "") : (endsGroup ? "rounded-bl-md" : ""), m.mine && !startsGroup && "rounded-tr-md", !m.mine && !startsGroup && "rounded-tl-md", m.out && !m.out.failed && "opacity-70")}>
                    <p className="sr-only">{t(m.mine ? "messages.you" : "messages.customer")}</p>
                    <p className="whitespace-pre-wrap break-words">{m.body}</p>
                    {m.photos?.length ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {m.photos.map((a) => (
                          <a key={a.id} href={a.url} target="_blank" rel="noreferrer" aria-label={t("messages.photo")}>
                            {/* A signed, short-lived link, so next/image cannot cache it. */}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={a.url} alt="" className="size-32 rounded-xl object-cover" />
                          </a>
                        ))}
                      </div>
                    ) : null}
                    {m.out ? (
                      <small className={cn("mt-0.5 flex items-center gap-2 text-[11px]", m.out.failed ? "font-semibold text-white" : "opacity-65")}>
                        {m.out.failed ? <>{t("messages.failed")}<button type="button" onClick={() => void deliver(m.out!.key, m.body)} className="rounded font-bold underline outline-none focus-visible:ring-2 focus-visible:ring-white">{t("messages.retry")}</button></> : t("messages.sending")}
                      </small>
                    ) : endsGroup ? (
                      <small className="mt-0.5 block text-[11px] opacity-65">
                        <time dateTime={m.at}>{format(new Date(m.at), "p", { locale: dl })}</time>
                        {lang ? ` · ${lang}` : ""}
                        {m.mine && m.readAt ? ` · ${t("messages.seen")}` : ""}
                      </small>
                    ) : null}
                  </li>
                </React.Fragment>
              )
            })}
          </ol>
          <div ref={endRef} />
        </div>
        {!atBottom ? (
          <button type="button" onClick={jump} className="absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-semibold text-ink shadow-float outline-none hover:bg-plate-quiet focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <ChevronDown className="size-4" aria-hidden />
            {fresh > 0 ? t("messages.jumpNew", { count: fresh }) : t("messages.jump")}
          </button>
        ) : null}
      </div>
      <div className="shrink-0 md:pt-3"><Composer disabled={closed} quick={quick} language={customerLanguage} saved={replies.data?.replies ?? []} onManageSaved={replies.data?.available ? () => setManaging(true) : undefined} onSend={send} /></div>
      <SavedRepliesPanel open={managing} onOpenChange={setManaging} replies={replies.data?.replies ?? []} defaultLanguage={merchant?.default_language ?? "en"} onChanged={replies.reload} />
    </div>
  )
}
