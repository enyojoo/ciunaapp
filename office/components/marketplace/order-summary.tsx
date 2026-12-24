import { t } from "@/lib/i18n"
import { Check } from "lucide-react"
import { formatDateTime } from "@/components/merchants/merchant-lib"
import { cn } from "@/lib/utils"

const cap = (v: string) => v.charAt(0).toUpperCase() + v.slice(1)
/** A state or enum value as readable text. "##hub" keeps these apart from the same words used elsewhere. */
export const words = (v: string) => t(`${cap(String(v).replace(/_/g, " "))}##hub`)

/** Status pills always carry text, colour only supports it. */
export const pill = (tone: "success" | "warning" | "neutral" | "destructive") =>
  cn(
    "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium",
    tone === "success" && "bg-success-surface text-success-text",
    tone === "warning" && "bg-warning-surface text-warning-text",
    tone === "destructive" && "bg-destructive-surface text-destructive-text",
    tone === "neutral" && "bg-neutral-surface text-neutral-text",
  )
export const payTone = (v: string) => (v === "paid" ? "success" : v === "failed" ? "destructive" : "warning")
export const fulfilTone = (v: string) => (v === "fulfilled" ? "success" : v === "cancelled" ? "destructive" : "neutral")

/** The one status that matters most, for the head of the record. */
export function OrderStatus({ order }: { order: any }) {
  if (order.fulfillment_state === "cancelled") return <span className={pill("destructive")}>{t("Cancelled##hub")}</span>
  if (order.overdue_at && order.fulfillment_state !== "fulfilled") return <span className={pill("destructive")}>{t("Overdue##order")}</span>
  if (order.payment_state !== "paid") return <span className={pill(payTone(order.payment_state))}>{words(order.payment_state)}</span>
  return <span className={pill(fulfilTone(order.fulfillment_state))}>{words(order.fulfillment_state)}</span>
}

type Step = { title: string; meta?: string; state: "done" | "now" | "next" }

/** Where the order is, from its own states. */
export function OrderTimeline({ order }: { order: any }) {
  const state: string = order.fulfillment_state
  const paid = ["paid", "refund_pending", "refunded"].includes(order.payment_state)
  const placed: Step = { title: t("Placed"), meta: order.created_at ? formatDateTime(order.created_at) : undefined, state: "done" }
  const accepted = ["accepted", "in_progress", "fulfilled"].includes(state)
  const steps: Step[] = state === "cancelled"
    ? [placed, { title: t("Cancelled##hub"), state: "done" }]
    : [
        placed,
        { title: paid ? t("Paid##hub") : t("Awaiting payment##hub"), state: paid ? "done" : "now" },
        { title: accepted ? t("Accepted##hub") : t("Awaiting seller"), state: accepted ? "done" : paid ? "now" : "next" },
        { title: t("Fulfilled##hub"), state: state === "fulfilled" ? "done" : accepted ? "now" : "next" },
      ]
  return (
    <ol aria-label={t("Order progress")}>
      {steps.map((s, i) => (
        <li key={s.title} className="flex gap-3" aria-current={s.state === "now" ? "step" : undefined}>
          <span className="flex flex-col items-center">
            <span aria-hidden className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border-2", s.state === "done" ? "border-success-text bg-success-text text-white" : s.state === "now" ? "border-primary" : "border-input-edge")}>
              {s.state === "done" ? <Check className="size-3" /> : null}
            </span>
            {i < steps.length - 1 ? <span aria-hidden className={cn("w-0.5 flex-1", s.state === "done" ? "bg-success-text" : "bg-border")} /> : null}
          </span>
          <span className="pb-3">
            <span className={cn("block text-sm", s.state === "next" ? "text-muted-foreground" : "font-semibold")}>{s.title}</span>
            {s.meta ? <span className="block text-xs text-muted-foreground">{s.meta}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  )
}
