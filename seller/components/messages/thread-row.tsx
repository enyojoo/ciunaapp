"use client"
import * as React from "react"
import { useT } from "@/lib/i18n"
import { useSeller } from "@/lib/session"
import { Avatar, Row } from "@/components/expert/ds"
import { agoShort, type Thread } from "./format"

/** One conversation: avatar, name, the order or booking it is about with the last message, and how long ago. */
export function ThreadRow({ thread, selected }: { thread: Thread; selected?: boolean }) {
  const { t } = useT()
  const { merchant } = useSeller()
  const name = thread.customerName ?? t("messages.customer")
  const context = t(merchant?.type === "expert" ? "messages.context.booking" : "messages.context.order", { id: thread.publicId })
  const last = `${thread.lastFrom === "merchant" ? `${t("messages.you")}: ` : ""}${thread.lastMessage}`
  return (
    <Row
      href={`/messages/${encodeURIComponent(thread.orderId)}`}
      ariaCurrent={selected}
      className={selected ? "bg-plate-quiet" : undefined}
      lead={<Avatar name={name} size={48} />}
      title={name}
      meta={<span className={thread.unread ? "block truncate font-semibold text-ink" : "block truncate"}>{context} · {last}</span>}
      badge={
        <span className={thread.unread ? "text-xs font-bold text-primary-text" : "text-xs text-ink-2"}>
          {thread.unread ? <span className="sr-only">{t("messages.unread", { count: thread.unread })}. </span> : null}
          <time dateTime={thread.lastAt}>{agoShort(thread.lastAt, t)}</time>
        </span>
      }
    />
  )
}
