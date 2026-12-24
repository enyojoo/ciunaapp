"use client"
import * as React from "react"
import { StatusBadge } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { useSeller } from "@/lib/session"
import { Avatar, Row } from "@/components/expert/ds"
import { STATUS_LABEL_KEY } from "@/components/orders/format"
import { agoShort, needsReply, type Thread } from "./format"

/** One conversation: avatar, name, the last message, the order's status and, when the customer is waiting, for how long. */
export function ThreadRow({ thread, selected }: { thread: Thread; selected?: boolean }) {
  const { t } = useT()
  const { merchant } = useSeller()
  const name = thread.customerName ?? t("messages.customer")
  const context = t(merchant?.type === "expert" ? "messages.context.booking" : "messages.context.order", { id: thread.publicId })
  const last = `${thread.lastFrom === "merchant" ? `${t("messages.you")}: ` : ""}${thread.lastMessage}`
  const waiting = needsReply(thread)
  return (
    <Row
      href={`/messages/${encodeURIComponent(thread.orderId)}`}
      ariaCurrent={selected}
      className={selected ? "bg-plate-quiet" : undefined}
      lead={<span className="relative inline-flex">
        <Avatar name={name} size={48} />
        {thread.unread ? <span aria-hidden className="absolute -right-0.5 -top-0.5 size-3.5 rounded-full border-2 border-white bg-primary" /> : null}
      </span>}
      title={<span className={thread.unread ? "font-bold" : undefined}>{name}</span>}
      meta={
        <>
          <span className={thread.unread ? "block min-w-0 break-words font-semibold text-ink" : "block min-w-0 break-words"}>{last}</span>
          <span className="mt-1 flex items-center gap-2">
            <StatusBadge status={thread.status} label={t(STATUS_LABEL_KEY[thread.status])} />
            <span className="min-w-0 break-words text-xs text-ink-2">{context}</span>
          </span>
        </>
      }
      badge={
        <span className="flex flex-col items-end gap-1">
          <span className={thread.unread ? "text-xs font-bold text-primary-text" : "text-xs text-ink-2"}>
            {thread.unread ? <span className="sr-only">{t("messages.unread", { count: thread.unread })}. </span> : null}
            <time dateTime={thread.lastAt}>{agoShort(thread.lastAt, t)}</time>
          </span>
          {waiting ? <span className="whitespace-nowrap rounded-full bg-warning-surface px-2 py-0.5 text-[11px] font-semibold text-warning-text">{t("messages.filter.needsReply")}</span> : null}
        </span>
      }
    />
  )
}
