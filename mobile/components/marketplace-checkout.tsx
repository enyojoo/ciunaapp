import { Media } from "@/components/ui/media"
import { PageSkeleton } from "@/components/page-skeleton"
import { hubLineHomePath } from "@/lib/hub"
import { useEffect, useRef, useState } from "react"
import { NARROW_COLUMN } from "@/lib/layout-metrics"
import { shortDay } from "@/lib/store-hours"
import { Animated, AppState, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native"
import AsyncStorage from "@react-native-async-storage/async-storage"
import * as Crypto from "expo-crypto"
import { useRouter } from "expo-router"
import { ReferenceLine } from "@/components/detail-kit"
import { Button } from "@/components/ui/button"
import { Sheet } from "@/components/ui/sheet"
import { haptic } from "@/lib/haptics"
import { StickyActionBar } from "@/components/ui/sticky-action-bar"
import { DesignIcon } from "@/components/ui/icon"
import { IconWell, ListGroup, ListRow } from "@/components/ui/list-row"
import { useTranslation } from "react-i18next"
import {
  useMarketplaceCheckout,
  type MarketplaceOrder,
  type PurchaseSource,
} from "@ciuna/shared/marketplace/use-checkout"
import { invalidateCheckoutWarm } from "@ciuna/shared/marketplace/checkout-warm"
import { deliveryRequestStage, isPointError, isSlotError, pickupNeedsSlot, pickupStage, DELIVERY_WINDOW_HOURS, formatPhone } from "@ciuna/shared"
import { fetchWithAuth } from "@/lib/api"
import { usePublicFlags } from "@/lib/use-public-flags"
import { useAuth } from "@/lib/auth-context"
import { Field } from "@/components/field"
import { PrimaryButton } from "@/components/primary-button"
import { ScreenScroll } from "@/components/screen"
import { MarketplacePayStep } from "@/components/marketplace-pay-step"
import { useToast } from "@/components/toast-provider"
import { OrderReviewCard } from "@/components/review-sheet"
import { OrderTimeline } from "@/components/order-timeline"
import { FulfilmentPicker } from "@/components/fulfilment-picker"
import { PickupSection } from "@/components/pickup-section"
import { PickupCodeCard } from "@/components/pickup-code-card"
import { DeliveryRequestForm } from "@/components/delivery-request-form"
import { DeliveryRequestCard } from "@/components/delivery-request-card"
import { pickupSlotLine, pickupWhen } from "@/lib/pickup-when"
import { BookingCard } from "@/components/booking-card"
import { StepBar } from "@/components/step-bar"
import { sessionWhen } from "@/lib/session-time"
import type { ExpertCatalogService } from "@/lib/types"
import { OrderPlaceCard, OrderStatusHeader } from "@/components/order-status-header"
import { BookingSessionCard } from "@/components/booking-session-card"
import { SellerChatCard, StickyMessageSeller } from "@/components/seller-chat-card"
import { prefetchYooKassaWidgetScript } from "@/components/yookassa-checkout-widget"
import { startYooKassaPayment, resumeYooKassaPayment, isYooKassaNativeAvailable } from "@/lib/yookassa-native"
import { hubCartPath } from "@/lib/hub"
import { addToHubCart, refreshHubCartByLine } from "@/lib/hub-cart"
import type { SavedAddress } from "@/lib/addresses"
import { toSelection } from "@/lib/product-options"
import { SavedAddressPicker } from "@/components/address-picker"
import { OrderDisputeCard } from "@/components/order-dispute"
import { OrderRequests } from "@/components/order-requests"
import { formatMoney } from "@/lib/money"
import { colors, radius, space, type as typeSize, ui } from "@/lib/theme"

function Choice({
  label,
  hint,
  selected,
  onPress,
}: {
  label: string
  /** A second, muted line: the fee and time, or the pickup hours. */
  hint?: string
  selected: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.choice, selected && styles.choiceActive]}
    >
      <Text style={[styles.choiceLabel, selected && styles.choiceLabelActive]}>{label}</Text>
      {hint ? <Text style={styles.choiceHint}>{hint}</Text> : null}
    </Pressable>
  )
}

function isOpenPay(order: MarketplaceOrder) {
  return order.nextAction === "pay" || order.nextAction === "checking"
}

/** In the buyer's own time, as they picked it. */
function formatSlot(slot: { start: string; end?: string; timezone?: string }, locale: string): string {
  const when = sessionWhen(slot, locale)
  return when ? `${when.day}, ${when.time}` : ""
}

function SummaryCard({
  title,
  publicId,
  lines,
  totals,
  fulfillmentMode,
  paymentState,
  label,
  slot,
  images,
  methodName,
  refund,
  collapse,
}: {
  /** One row for all items ("3 items") instead of a row each: the order is ready, so the code leads, not the bag. */
  collapse?: boolean
  /** Product photo per line, by product id. */
  images?: Record<string, string>
  /** The payment method the customer chose. */
  methodName?: string | null
  refund?: MarketplaceOrder["refund"]
  title: string
  publicId?: string
  /** Expert booking: when the session is, shown in its own time zone. */
  slot?: { start: string; end?: string; timezone?: string }
  lines: { id: string; productId?: string; quantity: number; title: string; unitPrice: number }[]
  totals: {
    productCurrency: string
    payCurrency: string
    marketplaceFee: number
    deliveryFee: number
    corridorFee: number
    total: number
  }
  fulfillmentMode?: string
  paymentState?: string
  label: (key: string, fallback: string) => string
}) {
  const { t, i18n } = useTranslation("app")
  const slotText = slot ? formatSlot(slot, i18n.language) : ""
  const subtotal = lines.reduce((n, l) => n + l.unitPrice * l.quantity, 0)
  const row = (key: string, title: string, value: string, subtitle?: string) => <ListRow key={key} title={title} subtitle={subtitle} value={value} chevron={false} />
  return (
    <ListGroup title={t("detail.summary", { defaultValue: "Summary" })}>
      {slotText ? row("slot", label("request.when", "When"), slotText) : null}
      {collapse && lines.length > 1 ? (
        <ListRow
          title={t("marketplace.itemsCount", { count: lines.reduce((n, l) => n + l.quantity, 0), defaultValue: "{{count}} items" })}
          value={formatMoney(subtotal, totals.productCurrency)}
          chevron={false}
        />
      ) : null}
      {(collapse && lines.length > 1 ? [] : lines).map((l) => (
        <ListRow
          key={l.id}
          title={l.quantity > 1 ? `${l.title} ×${l.quantity}` : l.title}
          value={formatMoney(l.unitPrice * l.quantity, totals.productCurrency)}
          leading={l.productId && images?.[l.productId] ? <Media uri={images[l.productId]} width={44} height={44} rounded={8} /> : undefined}
          chevron={false}
        />
      ))}
      {totals.marketplaceFee > 0 || totals.deliveryFee > 0 || !!totals.corridorFee ? row("sub", label("subtotal", "Subtotal"), formatMoney(subtotal, totals.productCurrency)) : null}
      {totals.marketplaceFee > 0 ? row("fee", label("serviceFee", "Service fee"), formatMoney(totals.marketplaceFee, totals.productCurrency)) : null}
      {fulfillmentMode === "pickup" ? row("pickup", label("pickup", "Pickup"), label("free", "Free")) : null}
      {/* No fee line and no price for a delivery request: the carrier is paid directly, Ciuna charges the goods only. */}
      {fulfillmentMode === "delivery_request" ? row("dr", label("delivery", "Delivery"), t("marketplace.fulfil.arrangedWithSeller", { defaultValue: "Arranged with the seller" })) : null}
      {fulfillmentMode === "delivery" && totals.deliveryFee > 0 ? row("df", label("deliveryFee", "Delivery fee"), formatMoney(totals.deliveryFee, totals.productCurrency)) : null}
      {!!totals.corridorFee ? row("cf", label("conversionFee", "Conversion fee"), formatMoney(totals.corridorFee, totals.payCurrency)) : null}
      {row("total", label("total", "Total to pay"), formatMoney(totals.total, totals.payCurrency))}
      {/* Only "Paid" adds anything here: unpaid, expired and checking are said by the header and banner, refunds by the refund row. */}
      {paymentState === "paid" ? row("pay", label("payment", "Payment"), label("paid", "Paid")) : null}
      {refund
        ? row(
            "refund",
            refund.state === "completed" && refund.completedAt ? label("refundDone", "Refunded") : label("refundOnItsWay", "Refund on its way"),
            formatMoney(refund.amount, refund.currency),
            refund.state === "completed" && refund.completedAt ? new Date(refund.completedAt).toLocaleDateString(i18n.language) : `${label("refundRequested", "requested")} ${new Date(refund.createdAt).toLocaleDateString(i18n.language)}`,
          )
        : null}
    </ListGroup>
  )
}

export function MarketplaceCheckout({
  source,
  customAmount = false,
  seed,
  onSlotUnavailable,
  service,
  vendorSlug,
  lineSlug,
  onCartGone,
}: {
  source: PurchaseSource
  customAmount?: boolean
  /** The store's slug: the pickup-slots endpoint is addressed by it (the quote does not carry it). */
  vendorSlug?: string
  /** Booking: the service, for the booking card. */
  service?: ExpertCatalogService | null
  /** Booking: the chosen time was taken by someone else; the caller returns to the time picker. */
  onSlotUnavailable?: () => void
  /** Food or Mart: where "back to the store" goes when the cart was already ordered. */
  lineSlug?: string
  /** Called once when the cart turns out to be already ordered, so the caller can forget it. */
  onCartGone?: () => void
  /** Instant paint from cart/product while quote loads. */
  seed?: {
    title: string
    lines: { id: string; quantity: number; title: string; unitPrice: number }[]
    currency: string
    total?: number
  }
}) {
  const { data: flags } = usePublicFlags()
  const maintenance = Boolean(flags?.maintenanceMode)
  const { profile } = useAuth(),
    { t, i18n } = useTranslation("app"),
    router = useRouter(),
    { showInfo } = useToast(),
    [amount, setAmount] = useState(""),
    [leaving, setLeaving] = useState(false),
    [step, setStep] = useState<"details" | "review">("details"),
    [showErrors, setShowErrors] = useState(false),
    // An unpaid order found on opening (from an earlier visit) is not shown as the payment screen on its own: the person
    // chooses to continue it or to cancel it. Set once they continue.
    [resumeAccepted, setResumeAccepted] = useState(false),
    // True from the moment a delivery option is chosen until the quote for that option is back. Continue stays off so the tap cannot skip ahead.
    [holdContinue, setHoldContinue] = useState(false),
    [slotsReload, setSlotsReload] = useState(0),
    [pointGone, setPointGone] = useState(false)
  const autoOnline = useRef(false)
  const actual =
    source.kind === "product" && customAmount ? { ...source, fundedAmount: Number(amount) } : source
  const c = useMarketplaceCheckout({
    source: actual,
    userId: profile?.id,
    fetcher: fetchWithAuth,
    storage: AsyncStorage,
    uuid: Crypto.randomUUID,
    gatewayMode: Platform.OS === "web" ? "embedded" : "native",
    initialName:
      [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
      profile?.email?.split("@")[0] ||
      "",
    initialPhone: profile?.phone || "",
  })
  useEffect(() => {
    if (c.error === "SLOT_UNAVAILABLE") onSlotUnavailable?.()
    // A pickup time was taken (or the point switched off) while paying: back to Details with a fresh list, form kept.
    if (source.kind !== "expert" && (isSlotError(c.error) || isPointError(c.error))) {
      setSlotsReload((n) => n + 1)
      setPointGone(isPointError(c.error))
      setStep("details")
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- react to the error code only
  }, [c.error])
  const label = (key: string, fallback: string) => t(`marketplace.${key}`, { defaultValue: fallback })

  const paying = !!(c.order && isOpenPay(c.order)) || leaving
  /** An unpaid order from an earlier visit, waiting for the person to continue or cancel it. */
  const restored = paying && !leaving && step === "details" && !resumeAccepted
  /** Review is its own step: after Continue, or when the person chose to resume an unpaid order. Never on its own. */
  const inReview = step === "review" || leaving || (paying && resumeAccepted)
  const doneOrder = !leaving && !!(c.order && !isOpenPay(c.order))
  /** Success screen: only for an order paid in this visit (not one opened from Activity), until "Track order". */
  const wasPaying = useRef(false)
  const [showSuccess, setShowSuccess] = useState(false)
  /** The store-build payment sheet was closed or failed: say so and offer Try again. */
  const [nativeFailed, setNativeFailed] = useState(false)
  useEffect(() => {
    if (paying) wasPaying.current = true
    else if (doneOrder && wasPaying.current && c.order?.payment_state === "paid") {
      wasPaying.current = false
      setShowSuccess(true)
      haptic.success()
    }
  }, [paying, doneOrder, c.order?.payment_state])
  const q = c.quote
  const snap = c.order?.snapshot
  const methods = snap?.methods || q?.methods || []
  const methodKey = methods.map((m) => `${m.id}:${m.rail}`).join(",")
  const attempt = c.order?.attempts[0]
  const seedTotals = seed
    ? {
        productCurrency: seed.currency,
        payCurrency: seed.currency,
        marketplaceFee: 0,
        deliveryFee: 0,
        corridorFee: 0,
        total:
          seed.total ??
          seed.lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0),
      }
    : null
  const totals = snap?.totals || q?.totals || seedTotals
  const chosenMode = c.fulfillmentMode || q?.fulfillmentMode
  const fulfillmentMode = snap?.fulfillmentMode || chosenMode
  const modes = snap?.modes || q?.modes || []
  /**
   * One-time online purchases (digital items, appointments) have nothing to ask: the name and phone come from the
   * profile, so checkout opens on Review and pay. Details appear only when the order needs a pickup, a delivery
   * request, extra answers for the seller, or a profile that lacks the name (or the phone the store requires).
   */
  // The name and phone come from the profile. Ask only for what it lacks (a phone only when the order needs one).
  const askName = !(profile?.first_name || profile?.last_name)
  const askPhone = !profile?.phone && (!!q?.requirePhone || chosenMode === "delivery_request")
  const needsFulfilment = modes.some((m) => m === "pickup" || m === "delivery" || m === "delivery_request")
  const needsAnswers = !!q && q.lines.some((l) => l.fields.length > 0)
  const skipDetails = !!q && modes.length <= 1 && !needsFulfilment && !needsAnswers && !!c.contactName.trim() && (!q.requirePhone || !!c.contactPhone.trim())
  useEffect(() => {
    if (skipDetails && step === "details" && !c.order) setStep("review")
  }, [skipDetails, step, c.order])
  const title = snap?.title || q?.title || seed?.title || ""
  // An empty array is truthy, so pick the first source that actually has lines.
  const lines = (snap?.lines?.length ? snap.lines : q?.lines?.length ? q.lines : seed?.lines) || []
  const timed = snap?.slotStart ? snap : q
  const slotTime = timed?.slotStart ? { start: timed.slotStart, end: timed.slotEnd, timezone: timed.timezone } : undefined
  const destHeading =
    fulfillmentMode === "delivery" || fulfillmentMode === "delivery_request"
      ? label("deliveryDetails", "Delivery details")
      : fulfillmentMode === "pickup"
        ? label("pickupDetails", "Pickup details")
        : label("contactDetails", "Your details")
  /** Everything Details needs except what a delivery request validates on Continue. A time or point change holds it until the quote is fresh. */
  const detailsReady =
    !!q?.checkoutReady &&
    q.fulfillmentMode === chosenMode &&
    !!c.contactName.trim() &&
    (!q.requirePhone || !!c.contactPhone.trim()) &&
    (chosenMode !== "delivery" || (!!c.deliveryZoneId && !!c.address.trim())) &&
    !c.refreshing &&
    !holdContinue
  /** Address and phone for a delivery request: errors show under the fields when Continue is pressed. */
  const requestIncomplete = chosenMode === "delivery_request" && (!c.address.trim() || !c.contactPhone.trim())
  const canAct = !!paying || (detailsReady && !requestIncomplete)
  const point = q?.pickupPoints?.find((p) => p.id === (c.pickupPointId || q.pickupPointId))
  const pointZone = point?.timeZone || q?.pickupTimeZone || ""
  const needsSlot = !!q && pickupNeedsSlot({ ...q, pickupPointId: point?.id })
  const locale = i18n.resolvedLanguage || i18n.language || "en"
  /** The button names the chosen time ("Continue · Pickup today 13:00"), or asks for one. */
  const continueLabel =
    needsSlot
      ? c.pickupSlotStart
        ? t("marketplace.slots.continue", { when: pickupWhen(c.pickupSlotStart, pointZone, locale, t), defaultValue: "Continue · Pickup {{when}}" })
        : t("marketplace.slots.chooseTime", { defaultValue: "Choose a time" })
      : label("continueToReview", "Continue to review")
  const activePayTab = "yookassa" as const
  const onlinePayment =
    attempt?.rail === "yookassa" && attempt.confirmation_token
      ? { transactionId: c.order!.public_id, confirmationToken: attempt.confirmation_token }
      : null
  const gatewayMode = Platform.OS === "web" ? "embedded" : "native"
  const moneyLabel = totals ? formatMoney(totals.total, totals.payCurrency) : ""
  const onlineCreating =
    !c.error &&
    activePayTab === "yookassa" &&
    !onlinePayment?.confirmationToken &&
    !!(
      canAct ||
      c.busy ||
      autoOnline.current ||
      !!seed ||
      !q ||
      (!!q.checkoutReady && !!c.contactName.trim())
    )
  /** Placeholder so pay frame paints immediately from cart before quote returns. */
  const payMethods =
    methods.length > 0
      ? methods
      : seed && !q
        ? [
            {
              id: "_pending_online",
              rail: "yookassa" as const,
              name: "Pay online",
              currency: seed.currency,
              instructions: {},
            },
          ]
        : []

  useEffect(() => {
    prefetchYooKassaWidgetScript()
  }, [])

  useEffect(() => {
    if (!methods.length) return
    const hasOnline = methods.some((m) => m.rail === "yookassa")
  }, [methodKey, attempt?.rail, attempt?.id])

  useEffect(() => {
    if (step !== "review") autoOnline.current = false
  }, [step])

  useEffect(() => {
    if (!holdContinue || c.refreshing) return
    if (c.fulfillmentMode && q?.fulfillmentMode !== c.fulfillmentMode) return
    setHoldContinue(false)
  }, [holdContinue, c.refreshing, c.fulfillmentMode, q?.fulfillmentMode, c.error])

  const cartOrdered = source.kind === "cart" && c.cartGone && !c.order
  useEffect(() => {
    if (cartOrdered) onCartGone?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when it becomes true
  }, [cartOrdered])

  useEffect(() => {
    if (step !== "review" || doneOrder || paying || !q || activePayTab !== "yookassa") return
    if (!q.methods.some((m) => m.rail === "yookassa")) return
    if (!canAct || c.busy || !c.contactName.trim() || c.error) return
    if (onlinePayment?.confirmationToken) return
    if (autoOnline.current) return
    autoOnline.current = true
    void handlePay()
  }, [step, q?.id, canAct, activePayTab, paying, doneOrder, c.busy, c.contactName, c.error, onlinePayment?.confirmationToken])

  if (cartOrdered)
    return (
      <View style={styles.orderedWrap}>
        <Text style={styles.orderedTitle}>{label("cartOrderedTitle", "This cart was already ordered")}</Text>
        <Text style={styles.orderedBody}>{label("cartOrderedBody", "Your order is in Activities. Add items to start a new one.")}</Text>
        <PrimaryButton label={label("viewOrders", "View my orders")} onPress={() => router.replace("/activities" as never)} />
        <PrimaryButton label={label("backToStore", "Back to the store")} variant="secondary" onPress={() => router.replace(hubLineHomePath(String(lineSlug || "food")) as never)} />
      </View>
    )

  if (doneOrder && showSuccess && c.order)
    return (
      <OrderPlacedScreen
        order={c.order}
        onTrack={() => setShowSuccess(false)}
        onChat={() => router.push(`/orders/${c.order!.id}/chat` as never)}
      />
    )

  if (doneOrder)
    return (
      <>
        <MarketplaceOrderView order={c.order!} onChange={c.saveOrder} />
        {["fulfilled", "cancelled"].includes(c.order!.fulfillment_state) && source.kind !== "cart" ? (
          <View style={styles.footerPad}>
            <PrimaryButton
              label={label("newPurchase", "Make another purchase")}
              onPress={() => void c.newPurchase()}
            />
          </View>
        ) : null}
      </>
    )

  /** Fee and time for delivery, cost and hours for pickup, from the quote (shown under each option). */
  function modeHint(mode: string): string | undefined {
    if (!q) return undefined
    if (mode === "delivery" && q.zones.length > 0) {
      const cheapest = q.zones.reduce((a, z) => (z.fee < a.fee ? z : a), q.zones[0])
      const etas = q.zones.map((z) => z.etaMinutes).filter((n): n is number => typeof n === "number")
      const fee = t("marketplace.fromFee", { fee: formatMoney(cheapest.fee, cheapest.currency), defaultValue: "From {{fee}}" })
      return etas.length ? fee + " · " + t("marketplace.etaMinutes", { n: Math.min(...etas), defaultValue: "{{n}} min" }) : fee
    }
    if (mode === "pickup") {
      const points = q.pickupPoints || []
      // One point: its hours. Several: the buyer sees each point's hours in the list below.
      return [label("free", "Free"), points.length > 1 ? undefined : points[0]?.hoursText || q.pickupHours].filter(Boolean).join(" · ")
    }
    if (mode === "online_appointment") return t("marketplace.appt.onlineHint", { defaultValue: "The meeting link arrives after payment" })
    if (mode === "in_person_appointment") return [q.meetingCity ? t("marketplace.appt.meetsIn", { city: q.meetingCity, defaultValue: "Meets in {{city}}" }) : "", q.instructions?.trim()].filter(Boolean).join(" · ") || t("marketplace.appt.inPersonHint", { defaultValue: "The expert shares the place after payment" })
    if (mode === "delivery_request") return t("marketplace.fulfil.costArranged", { defaultValue: "Cost arranged with the seller" })
    return undefined
  }


  /** A saved address fills the address, and the name and phone it was saved with. */
  function pickAddress(a: SavedAddress, chosenByPerson: boolean) {
    c.setAddress(a.addressLine)
    if (a.phone && (chosenByPerson || !c.contactPhone.trim())) c.setContactPhone(a.phone)
    if (a.recipientName && chosenByPerson) c.setContactName(a.recipientName)
  }

  /** Cancels the open order (and, for a cart, returns to the cart so the person can start again). */
  async function cancelOrder() {
    const slug = (c.order?.line || "mart") as "food" | "mart"
    if (source.kind === "cart") setLeaving(true)
    const result = await c.action("cancel", {})
    if (!result?.order) {
      setLeaving(false)
      return
    }
    if (source.kind !== "cart") return
    invalidateCheckoutWarm(source.cartId)
    showInfo(label("orderCancelled", "Order cancelled"))
    await refreshHubCartByLine(slug)
    await c.newPurchase()
    router.replace(hubCartPath(slug) as never)
  }

  async function handlePay() {
    if (maintenance) return
    if (c.order && c.order.nextAction === "pay") {
      if (attempt?.rail !== "yookassa") {
        await c.action("payment-attempts", { rail: "yookassa", gatewayMode })
      } else if (Platform.OS !== "web") {
        await nativePay(c.order, attempt)
      }
      return c.order
    }
    const online = methods.find((m) => m.rail === "yookassa")
    const order = await c.submit(online ? { methodId: online.id } : undefined)
    if (order && Platform.OS !== "web") {
      const a = order.attempts[0]
      if (a?.rail === "yookassa") await nativePay(order, a)
    }
    return order
  }

  async function nativePay(order: MarketplaceOrder, a: MarketplaceOrder["attempts"][0]) {
    let result: string | void = undefined
    try {
      if (!isYooKassaNativeAvailable()) throw Error("NATIVE_BUILD_REQUIRED")
      if (a.confirmation_mode === "embedded") {
        await Linking.openURL(`https://app.ciuna.com/hub/orders/${order.public_id}`)
      } else if (a.confirmation_url && a.native_payment_type) {
        result = await resumeYooKassaPayment(a.confirmation_url, a.native_payment_type)
      } else if (a.state === "created") {
        result = await startYooKassaPayment({
          transactionId: order.public_id,
          attemptId: a.id,
          amount: order.snapshot.totals.total,
          currency: order.snapshot.totals.payCurrency,
          shopName: "Ciuna",
          description: order.snapshot.title,
        })
      }
      // A closed or declined payment sheet is not an error to throw: say plainly nothing was charged.
      setNativeFailed(result === "cancelled" || result === "failed")
      await c.refresh()
    } catch {
      setNativeFailed(true)
    }
  }


  /** A booking says what, when, where and how much on one card. Price lines show only when they add up to something else. */
  const online = fulfillmentMode !== "in_person_appointment"
  const bookingEl = totals && source.kind === "expert" ? (
    <BookingCard
      service={service}
      title={title}
      slot={slotTime}
      meet={fulfillmentMode && (inReview || modes.length <= 1) ? { online, title: t(`marketplace.${fulfillmentMode}`, { defaultValue: online ? "Online appointment" : "In-person appointment" }), note: modeHint(fulfillmentMode) } : undefined}
      rows={
        totals.corridorFee || totals.marketplaceFee > 0 || totals.productCurrency !== totals.payCurrency
          ? [
              { label: label("subtotal", "Subtotal"), value: formatMoney(lines.reduce((n, l) => n + l.unitPrice * l.quantity, 0), totals.productCurrency) },
              ...(totals.marketplaceFee > 0 ? [{ label: label("serviceFee", "Service fee"), value: formatMoney(totals.marketplaceFee, totals.productCurrency) }] : []),
              ...(totals.corridorFee ? [{ label: label("conversionFee", "Conversion fee"), value: formatMoney(totals.corridorFee, totals.payCurrency) }] : []),
            ]
          : []
      }
      total={{ label: label("total", "Total to pay"), value: moneyLabel }}
    />
  ) : null

  const summaryEl = bookingEl ? bookingEl : totals ? (
    <SummaryCard
      title={title}
      publicId={c.order?.public_id}
      lines={lines}
      totals={totals}
      fulfillmentMode={fulfillmentMode}
      paymentState={paying && c.order ? c.order.payment_state : undefined}
      label={label}
      slot={slotTime}
    />
  ) : null
  const detailsBar = !inReview && !restored && !!(q || seed) && !!totals && !doneOrder
  const continueHint = needsSlot && !c.pickupSlotStart ? t("marketplace.slots.pickHint", { defaultValue: "Pick a pickup time to continue" }) : null

  return (
    <View style={styles.checkoutRoot}>
    <ScreenScroll keyboard edges={detailsBar ? ["left", "right"] : ["left", "right", "bottom"]} contentStyle={detailsBar ? { ...styles.scroll, paddingBottom: 112 } : styles.scroll}>
      {!!c.error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>
            {t(`marketplace.errors.${c.error}`, {
              defaultValue: label("retryError", "We could not complete that step. Please try again."),
            })}
          </Text>
        </View>
      )}

      {customAmount && !paying && (
        <Field
          label={label("amount", "Amount")}
          accessibilityLabel={label("amount", "Amount")}
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
        />
      )}

      {skipDetails && source.kind !== "expert" ? null : (
        <StepBar
          steps={
            source.kind === "expert"
              ? skipDetails
                ? [label("progressTime", "Time"), label("progressReview", "Review")]
                : [label("progressTime", "Time"), label("progressDetails", "Details"), label("progressReview", "Review")]
              : [label("progressDetails", "Details"), label("progressReview", "Review")]
          }
          active={(source.kind === "expert" && !skipDetails ? 1 : 0) + (inReview || doneOrder ? 1 : 0)}
        />
      )}

      {!q && !c.order && !c.error ? (
        <PageSkeleton variant="detail" />
      ) : null}

      {(q || snap || seed) && totals && (
        <View style={styles.stack}>
          {maintenance ? (
            <View style={styles.zoneBanner} accessibilityRole="alert">
              <Text style={styles.zoneTitle}>{label("maintenanceTitle", "Checkout is paused")}</Text>
              <Text style={styles.zoneBody}>{label("maintenanceBody", "We are in maintenance. You can look around, and pay when we are back.")}</Text>
            </View>
          ) : null}
          {q?.storeClosed ? (
            <View style={styles.zoneBanner} accessibilityRole="alert">
              <Text style={styles.zoneTitle}>{q.storeClosed.paused ? label("storePausedTitle", "This store is taking a break") : label("storeClosedTitle", "This store is closed right now")}</Text>
              {q.storeClosed.opensAt ? (
                <Text style={styles.zoneBody}>
                  {t("marketplace.storeOpensAt", {
                    day: shortDay(q.storeClosed.opensAt.day as "mon", i18n.language),
                    time: q.storeClosed.opensAt.time,
                    defaultValue: "It opens {{day}} {{time}}.",
                  })}
                </Text>
              ) : null}
            </View>
          ) : null}
          {inReview || restored || (q || seed) ? summaryEl : null}

          {restored && c.order ? (
            <View style={styles.resumeCard} accessibilityRole="alert">
              <Text style={styles.resumeTitle}>{label("resumeTitle", "You have an unpaid order")}</Text>
              <Text style={styles.resumeBody}>
                {t("marketplace.resumeBody", { id: c.order.public_id, defaultValue: "Order {{id}} is waiting for payment. Continue to pay for it, or cancel it and start again." })}
              </Text>
              <PrimaryButton label={label("resumeContinue", "Continue to payment")} onPress={() => setResumeAccepted(true)} />
              {c.order.canCancel ? <PrimaryButton label={label("cancel", "Cancel order")} variant="secondary" busy={c.busy} onPress={() => void cancelOrder()} /> : null}
            </View>
          ) : null}

          {!inReview && !restored && q && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{destHeading}</Text>
              <View style={styles.sectionCard}>
                {q && (modes.length > 1 || modes.some((m) => m === "pickup" || m === "delivery" || m === "delivery_request")) && (
                  <FulfilmentPicker
                    modes={modes}
                    selected={chosenMode || q.fulfillmentMode}
                    hint={modeHint}
                    onSelect={(mode) => {
                      if (mode === (c.fulfillmentMode || q.fulfillmentMode)) return
                      setHoldContinue(true)
                      setShowErrors(false)
                      setPointGone(false)
                      c.setFulfillmentMode(mode)
                    }}
                  />
                )}

                {chosenMode === "pickup" && q && (
                  <View style={styles.blockGap}>
                    <PickupSection
                      quote={q}
                      vendorSlug={vendorSlug || q.vendorSlug}
                      pointId={c.pickupPointId || q.pickupPointId || ""}
                      onPoint={(id) => {
                        setPointGone(false)
                        c.setPickupPointId(id)
                      }}
                      slotStart={c.pickupSlotStart}
                      onSlot={c.setPickupSlotStart}
                      reloadKey={slotsReload}
                      pointGone={pointGone}
                    />
                    {!!q.fulfillmentNotes && (
                      <View style={styles.infoBlock}>
                        <View style={styles.infoRow}>
                          <Text style={styles.infoLabel}>{label("fulfillmentNotes", "Notes")}</Text>
                          <Text style={styles.infoValue}>{q.fulfillmentNotes}</Text>
                        </View>
                      </View>
                    )}
                    {!q.pickupPoints?.length && !!q.pickupLocation && (
                      <View style={styles.infoBlock}>
                        <View style={styles.infoRow}>
                          <Text style={styles.infoLabel}>{label("pickupLocation", "Pickup location")}</Text>
                          <Text style={styles.infoValue}>{q.pickupLocation}</Text>
                        </View>
                        {!!q.pickupHours && (
                          <View style={styles.infoRow}>
                            <Text style={styles.infoLabel}>{label("pickupHours", "Pickup hours")}</Text>
                            <Text style={styles.infoValue}>{q.pickupHours}</Text>
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                )}

                {chosenMode === "delivery_request" && q && (
                  <View style={styles.blockGap}>
                    {q.minOrder && !q.minOrder.met ? (
                      <View style={styles.zoneBanner} accessibilityRole="alert">
                        <Text style={styles.zoneBody}>
                          {t("marketplace.minOrderBanner", {
                            min: formatMoney(q.minOrder.amount, q.minOrder.currency),
                            more: formatMoney(q.minOrder.amount - q.totals.subtotal, q.minOrder.currency),
                            defaultValue: "Delivery needs a {{min}} minimum. Add {{more}} more, or pick up instead.",
                          })}
                        </Text>
                        {modes.includes("pickup") ? (
                          <PrimaryButton label={label("pickupInstead", "Pick up instead")} variant="secondary" onPress={() => { setHoldContinue(true); c.setFulfillmentMode("pickup") }} />
                        ) : null}
                      </View>
                    ) : null}
                    {q.serviceCities?.length ? (
                      <View style={styles.cityNote}>
                        <Text style={styles.zoneBody}>
                          {t("marketplace.fulfil.arrangesIn", { cities: q.serviceCities.join(", "), defaultValue: "This store arranges delivery in {{cities}}." })}
                        </Text>
                      </View>
                    ) : null}
                    <SavedAddressPicker value={c.address} onPick={pickAddress} />
                    <DeliveryRequestForm
                      address={c.address}
                      onAddress={c.setAddress}
                      addressError={showErrors && !c.address.trim()}
                      window={c.deliveryWindow}
                      onWindow={c.setDeliveryWindow}
                      note={c.deliveryNote}
                      onNote={c.setDeliveryNote}
                    />
                  </View>
                )}

                {chosenMode === "delivery" && q && (
                  <View style={styles.blockGap}>
                    {q.minOrder && !q.minOrder.met ? (
                      <View style={styles.zoneBanner} accessibilityRole="alert">
                        <Text style={styles.zoneBody}>
                          {t("marketplace.minOrderBanner", {
                            min: formatMoney(q.minOrder.amount, q.minOrder.currency),
                            more: formatMoney(q.minOrder.amount - q.totals.subtotal, q.minOrder.currency),
                            defaultValue: "Delivery needs a {{min}} minimum. Add {{more}} more, or pick up instead.",
                          })}
                        </Text>
                        {modes.includes("pickup") ? (
                          <PrimaryButton
                            label={label("pickupInstead", "Pick up instead")}
                            variant="secondary"
                            onPress={() => { setHoldContinue(true); c.setFulfillmentMode("pickup") }}
                          />
                        ) : null}
                      </View>
                    ) : null}
                    <Text style={styles.fieldLabel}>{label("zone", "Delivery area")}</Text>
                    {q.zones.length === 0 ? (
                      <View style={styles.zoneBanner} accessibilityRole="alert">
                        <Text style={styles.zoneTitle}>{label("zoneNotServedTitle", "We can't deliver here yet")}</Text>
                        <Text style={styles.zoneBody}>{label("noZones", "Delivery is not available for this store yet.")}</Text>
                        {modes.includes("pickup") ? (
                          <PrimaryButton
                            label={label("pickupInstead", "Pick up instead")}
                            variant="secondary"
                            onPress={() => { setHoldContinue(true); c.setFulfillmentMode("pickup") }}
                          />
                        ) : null}
                      </View>
                    ) : (
                      q.zones.map((z) => (
                        <Choice
                          key={z.id}
                          label={`${z.city} · ${z.district} · ${formatMoney(z.fee, z.currency)}${z.etaMinutes ? ` · ${t("marketplace.etaMinutes", { n: z.etaMinutes, defaultValue: "{{n}} min" })}` : ""}`}
                          selected={c.deliveryZoneId === z.id}
                          onPress={() => c.setDeliveryZoneId(z.id)}
                        />
                      ))
                    )}
                    {!c.deliveryZoneId && q.zones.length > 0 && (
                      <Text style={styles.meta}>{label("chooseZone", "Choose a delivery area")}</Text>
                    )}
                    {q.zones.length > 0 ? (
                      <>
                        <SavedAddressPicker value={c.address} onPick={pickAddress} />
                        <Field
                          label={label("address", "Delivery address")}
                          accessibilityLabel={label("address", "Delivery address")}
                          value={c.address}
                          onChangeText={c.setAddress}
                          error={c.deliveryZoneId && !c.address.trim() ? label("addressRequired", "Enter the street and apartment so the courier can find you.") : undefined}
                        />
                      </>
                    ) : null}
                  </View>
                )}

                {(chosenMode === "digital" || (!q && seed)) && (
                  <Text style={styles.note}>
                    {label(
                      "digitalAccessNote",
                      "Access and purchase details will be available on your order after payment.",
                    )}
                  </Text>
                )}

                {q
                  ? q.lines.map((l) =>
                      l.fields.map((f) => (
                        <View key={`${l.id}:${f.key}`}>
                          {f.type === "select" ? (
                            <View style={styles.blockGap}>
                              <Text style={styles.fieldLabel}>{f.label}</Text>
                              {f.options?.map((o) => (
                                <Choice
                                  key={o.value}
                                  label={o.label}
                                  selected={c.answers[l.id]?.[f.key] === o.value}
                                  onPress={() =>
                                    c.setAnswers((a) => ({
                                      ...a,
                                      [l.id]: { ...a[l.id], [f.key]: o.value },
                                    }))
                                  }
                                />
                              ))}
                            </View>
                          ) : (
                            <Field
                              label={`${l.title} · ${f.label}${f.required ? " *" : ""}`}
                              accessibilityLabel={f.label}
                              multiline={f.type === "textarea"}
                              keyboardType={f.type === "number" ? "decimal-pad" : "default"}
                              value={String(c.answers[l.id]?.[f.key] ?? "")}
                              onChangeText={(v) =>
                                c.setAnswers((a) => ({
                                  ...a,
                                  [l.id]: {
                                    ...a[l.id],
                                    [f.key]: f.type === "number" ? Number(v) : v,
                                  },
                                }))
                              }
                            />
                          )}
                        </View>
                      )),
                    )
                  : null}

                {askName ? (
                <Field
                  label={label("contactName", "Your name")}
                  accessibilityLabel={label("contactName", "Your name")}
                  value={c.contactName}
                  onChangeText={c.setContactName}
                  autoComplete="name"
                  error={!c.contactName.trim() ? label("contactNameRequired", "Enter the name for this order.") : undefined}
                />
                ) : null}
                {askPhone ? (
                <Field
                  label={`${label("contactPhone", "Phone")}${q?.requirePhone || q?.fulfillmentMode === "delivery_request" ? " *" : ""}`}
                  accessibilityLabel={label("contactPhone", "Phone")}
                  value={c.contactPhone}
                  onChangeText={(v) => c.setContactPhone(formatPhone(v))}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                  error={
                    (q?.requirePhone && q?.fulfillmentMode !== "delivery_request" && !c.contactPhone.trim()) || (showErrors && q?.fulfillmentMode === "delivery_request" && !c.contactPhone.trim())
                      ? label("contactPhoneRequired", "A phone number is needed for this order.")
                      : undefined
                  }
                />
                ) : null}

                {chosenMode !== "delivery_request" ? (
                  <>
                    <Field
                      label={label("note", "Order note")}
                      accessibilityLabel={label("note", "Order note")}
                      value={c.note}
                      onChangeText={(v) => c.setNote(v.slice(0, 1000))}
                      maxLength={1000}
                      multiline
                    />
                    <Text style={styles.meta}>{`${[...c.note].length} / 1000`}</Text>
                  </>
                ) : null}

                {q && !q.checkoutReady && !needsSlot && (
                  <Text style={styles.warn}>
                    {q.methods.length === 0
                      ? label("noPayMethod", "Online payment is not available for this item yet.")
                      : label("unavailable", "Choose the required options. Checkout may not yet be available for this offering.")}
                  </Text>
                )}
              </View>
            </View>
          )}


          {inReview && (q || seed) && !skipDetails && (
            <View style={styles.section}>
              <View style={styles.recapHead}>
                <Text style={styles.sectionTitle}>{destHeading}</Text>
                {!paying ? (
                  <Pressable onPress={() => setStep("details")} hitSlop={8} accessibilityRole="button">
                    <Text style={styles.link}>{label("edit", "Edit")}</Text>
                  </Pressable>
                ) : null}
              </View>
              <View style={styles.sectionCard}>
                <Text style={styles.infoValue}>
                  {[c.contactName.trim(), c.contactPhone.trim()].filter(Boolean).join(" · ")}
                </Text>
                {fulfillmentMode === "delivery" && c.address.trim() ? <Text style={styles.infoValue}>{c.address.trim()}</Text> : null}
                {fulfillmentMode === "delivery_request" ? (
                  <>
                    <Text style={styles.infoValue}>{c.address.trim()}</Text>
                    <Text style={styles.meta}>{`${label("request.when", "When")}: ${t(`marketplace.request.window.${c.deliveryWindow}`, { defaultValue: c.deliveryWindow })}, ${DELIVERY_WINDOW_HOURS[c.deliveryWindow]}`}</Text>
                    {c.deliveryNote.trim() ? <Text style={styles.meta}>{c.deliveryNote.trim()}</Text> : null}
                    <Text style={styles.meta}>{t("marketplace.request.carrierPaid", { defaultValue: "The carrier is paid separately. Ciuna charges the goods only." })}</Text>
                  </>
                ) : null}
                {fulfillmentMode === "pickup" && (point?.name || q?.pickupLocation) ? (
                  <Text style={styles.infoValue}>{[point?.name, point?.address || q?.pickupLocation].filter(Boolean).join(" · ")}</Text>
                ) : null}
                {fulfillmentMode === "pickup" && q?.pickupSlotStart && pointZone ? (
                  <Text style={styles.infoValue}>{pickupSlotLine(q.pickupSlotStart, q.pickupSlotEnd, pointZone, locale, t)}</Text>
                ) : null}
                {fulfillmentMode !== "delivery_request" && c.note.trim() ? <Text style={styles.meta}>{c.note.trim()}</Text> : null}
              </View>
            </View>
          )}

          {inReview && nativeFailed && Platform.OS !== "web" ? (
            <View style={styles.zoneBanner} accessibilityRole="alert">
              <Text style={styles.zoneTitle}>{t("hub.pay.didNotGoThrough", { defaultValue: "Payment did not go through" })}</Text>
              <Text style={styles.zoneBody}>{t("hub.pay.notCharged", { defaultValue: "You were not charged." })}</Text>
              <PrimaryButton label={t("hub.pay.tryAgain", { defaultValue: "Try again" })} variant="secondary" onPress={() => { if (c.order && attempt) void nativePay(c.order, attempt) }} />
            </View>
          ) : null}

          {inReview && (payMethods.length > 0 || !!q) && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{label("paymentHeading", "Complete payment")}</Text>
              {c.order && Number.isFinite(Date.parse(c.order.payment_deadline)) ? (
                <Text style={styles.meta}>
                  {t("marketplace.payBy", { time: new Date(c.order.payment_deadline).toLocaleString(i18n.language, { dateStyle: "medium", timeStyle: "short" }), defaultValue: "Pay by {{time}}. After that the order is released." })}
                </Text>
              ) : null}
              <MarketplacePayStep
                methods={payMethods}
                amountLabel={moneyLabel}
                onlinePayment={Platform.OS === "web" ? onlinePayment : null}
                busy={c.busy}
                canAct={canAct}
                onWidgetCompleted={() => void c.refresh()}
                onWidgetFailed={() => void c.refresh()}
                onRetry={() => void c.action("payment-attempts", { rail: "yookassa", gatewayMode })}
                onCreate={c.error && !onlinePayment?.confirmationToken ? () => void handlePay() : undefined}
                hideOnlineCta
                onlineCreating={onlineCreating}
                showNativePay={Platform.OS !== "web" && !!c.order && attempt?.rail === "yookassa"}
                onNativePay={() => {
                  if (c.order && attempt) void nativePay(c.order, attempt)
                }}
              />
            </View>
          )}

          {(paying || leaving) && !restored && (c.order?.canCancel || leaving) ? (
            <PrimaryButton
              label={label("cancel", "Cancel order")}
              variant="secondary"
              busy={c.busy || leaving}
              disabled={leaving}
              onPress={() => void cancelOrder()}
            />
          ) : null}
        </View>
      )}
    </ScreenScroll>
    {detailsBar ? (
      <StickyActionBar hint={continueHint}>
        <Button
          size="lg"
          label={continueLabel}
          disabled={!detailsReady || c.busy}
          onPress={() => {
            if (holdContinue || c.refreshing || !detailsReady) return
            if (requestIncomplete) {
              setShowErrors(true)
              return
            }
            setShowErrors(false)
            setStep("review")
          }}
        />
      </StickyActionBar>
    ) : null}
    </View>
  )
}

/** MobileCheckout success: animated check, "Order placed", who has it, the timeline, then Chat and Track order. */
function OrderPlacedScreen({ order, onTrack, onChat }: { order: MarketplaceOrder; onTrack: () => void; onChat: () => void }) {
  const { t } = useTranslation("app")
  const scale = useRef(new Animated.Value(0.5)).current
  useEffect(() => {
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, friction: 5 }).start()
  }, [scale])
  const seller = (order as { seller?: { name?: string } }).seller?.name
  return (
    <View style={styles.checkoutRoot}>
      <ScreenScroll edges={["left", "right"]} contentStyle={{ ...styles.scroll, alignItems: "center", paddingBottom: 112 }}>
        <Animated.View style={[styles.placedCheck, { transform: [{ scale }] }]}>
          <DesignIcon name="check" size={48} color={colors.successText} />
        </Animated.View>
        <Text style={styles.placedTitle}>{t("marketplace.orderPlaced", { defaultValue: "Order placed" })}</Text>
        <Text style={styles.placedBody}>
          {seller
            ? t("marketplace.orderPlacedBody", { seller, defaultValue: "{{seller}} has your order and will confirm it shortly." })
            : t("marketplace.orderPlacedBodyNoSeller", { defaultValue: "The seller has your order and will confirm it shortly." })}
        </Text>
        <View style={styles.placedTimeline}>
          <OrderTimeline order={order} />
        </View>
      </ScreenScroll>
      <StickyActionBar>
        <View style={styles.placedActions}>
          <View style={{ flex: 1 }}>
            <Button variant="secondary" size="lg" label={t("marketplace.chat", { defaultValue: "Chat" })} onPress={onChat} />
          </View>
          <View style={{ flex: 1 }}>
            <Button size="lg" label={t("marketplace.trackOrder", { defaultValue: "Track order" })} onPress={onTrack} />
          </View>
        </View>
      </StickyActionBar>
    </View>
  )
}

export function MarketplaceOrderView({
  order: initial,
  onChange,
  chatInline,
}: {
  order: MarketplaceOrder
  onChange?: (order: MarketplaceOrder) => unknown
  /** The conversation is already beside the order (wide web), so the Message seller bar is not needed. */
  chatInline?: boolean
}) {
  const [order, setOrder] = useState(initial),
    [error, setError] = useState(""),
    [payFailed, setPayFailed] = useState(false),
    [busy, setBusy] = useState(false),
    [cancelOpen, setCancelOpen] = useState(false),
    [cancelling, setCancelling] = useState(false),
    { t, i18n } = useTranslation("app")
  const router = useRouter()
  const label = (key: string, fallback: string) => t(`marketplace.${key}`, { defaultValue: fallback })
  const { showError, showSuccess } = useToast()
  // The sheet stays open with a busy button while the order is cancelled; then a toast confirms it, or says it did not work.
  const confirmCancel = async () => {
    setCancelling(true)
    const done = await action("cancel")
    setCancelling(false)
    if (done) {
      setCancelOpen(false)
      haptic.success()
      showSuccess(done.order?.payment_state === "refund_pending" || order.payment_state === "paid" ? label("cancelledRefund", "Order cancelled. Your refund is on its way.") : label("orderCancelled", "Order cancelled"))
    } else {
      showError(label("cancelFailed", "We could not cancel this order. Try again, or report a problem."))
    }
  }
  // Mart and Food: put the same items back in the cart at today's prices, then open the cart.
  const buyAgain = async () => {
    const slug = order.snapshot.vendorSlug
    const line = order.line === "mart" ? "mart" : "food"
    const items = order.snapshot.lines.filter((l) => l.productId)
    if (!slug || items.length === 0) return
    setBusy(true)
    try {
      const res = await fetchWithAuth(`/api/hub/vendors/${encodeURIComponent(slug)}?service_line=${line}`)
      const vendorId = res.ok ? ((await res.json()) as { vendor?: { id?: string } | null }).vendor?.id : null
      if (!vendorId) throw new Error("store")
      for (const l of items) await addToHubCart({ vendorId, serviceLineSlug: line, hubProductId: String(l.productId), quantity: l.quantity, options: toSelection(l.options) })
      router.push(hubCartPath(line) as never)
    } catch {
      showError(label("buyAgainFailed", "Some items are not available right now."))
    } finally {
      setBusy(false)
    }
  }
  const methods = order.snapshot.methods
  const attempt = order.attempts[0]
  const methodKey = methods.map((m) => `${m.id}:${m.rail}`).join(",")
  const gatewayMode = Platform.OS === "web" ? "embedded" : "native"

  async function load() {
    const r = await fetchWithAuth(`/api/hub/orders/${initial.id}`)
    if (r.ok) {
      const d = await r.json()
      setOrder(d.order)
      onChange?.(d.order)
    }
  }
  useEffect(() => {
    setOrder(initial)
  }, [initial])
  useEffect(() => {
    const timer = setInterval(() => void load(), 5000),
      subscription = AppState.addEventListener("change", (s) => {
        if (s === "active") void load()
      })
    return () => {
      clearInterval(timer)
      subscription.remove()
    }
  }, [initial.id])

  async function action(path: string, body: unknown = {}) {
    setBusy(true)
    setError("")
    try {
      const r = await fetchWithAuth(`/api/hub/orders/${order.id}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      const d = await r.json()
      if (!r.ok) throw Error(d.errorCode || d.error)
      await load()
      return d
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }


  async function nativePay() {
    const a = order.attempts[0]
    if (!a) return
    setBusy(true)
    setPayFailed(false)
    let result: string | void = undefined
    try {
      if (!isYooKassaNativeAvailable()) throw Error("NATIVE_BUILD_REQUIRED")
      if (a.confirmation_mode === "embedded") {
        await Linking.openURL(`https://app.ciuna.com/hub/orders/${order.public_id}`)
      } else if (a.confirmation_url && a.native_payment_type) {
        result = await resumeYooKassaPayment(a.confirmation_url, a.native_payment_type)
      } else if (a.state === "created") {
        result = await startYooKassaPayment({
          transactionId: order.public_id,
          attemptId: a.id,
          amount: order.snapshot.totals.total,
          currency: order.snapshot.totals.payCurrency,
          shopName: "Ciuna",
          description: order.snapshot.title,
        })
      }
      setPayFailed(result === "cancelled" || result === "failed")
      await load()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const chatClosesRaw = (order as { chat?: { closesAt?: string | null } }).chat?.closesAt
  const chatClosesAt = chatClosesRaw && !Number.isNaN(new Date(chatClosesRaw).getTime()) ? new Date(chatClosesRaw) : null

  /** While the seller is still working on it, Message seller is the page's one action, in the bar at the bottom. */
  const live = order.payment_state === "paid" && ["awaiting_acceptance", "accepted", "in_progress"].includes(order.fulfillment_state)

  const pay =
    order.nextAction === "pay" && !["failed", "superseded", "succeeded"].includes(attempt?.state || "")
  const onlinePayment =
    pay && attempt?.rail === "yookassa" && attempt.confirmation_token
      ? { transactionId: order.public_id, confirmationToken: attempt.confirmation_token }
      : null
  const activePayTab = "yookassa" as const
  // Store builds pay through the provider's sheet: one button, pinned to the bottom.
  /** What was bought sits under the seller. The pickup code leads once an order is ready, and payment leads while unpaid. */
  const itemsFirst = !pay && pickupStage(order) !== "ready"
  const items = (
    <SummaryCard
      title={order.snapshot.title}
      lines={order.snapshot.lines}
      totals={order.snapshot.totals}
      fulfillmentMode={order.fulfillment_mode}
      paymentState={order.payment_state}
      label={label}
      slot={order.snapshot.slotStart ? { start: order.snapshot.slotStart, end: order.snapshot.slotEnd, timezone: order.snapshot.timezone } : undefined}
      images={order.lineImages}
      methodName={order.paymentMethodName}
      refund={order.refund}
      collapse={pickupStage(order) === "ready"}
    />
  )
  const stickyPay = pay && methods.length > 0 && Platform.OS !== "web" && attempt?.rail === "yookassa" && order.nextAction !== "checking"
  // The bar owns the space at the bottom of the phone, so the page above it does not add it again.
  const barShown = Boolean(stickyPay || (live && !chatInline))

  return (
    <View style={{ flex: 1 }}>
    <ScreenScroll keyboard edges={barShown ? ["left", "right"] : ["left", "right", "bottom"]} contentStyle={barShown ? { ...styles.scroll, paddingBottom: 24 } : styles.scroll}>
      <View style={styles.stack}>
        {order.nextAction === "checking" ? (
          <View style={styles.zoneBanner} accessibilityRole="alert">
            <Text style={styles.zoneTitle}>{t("marketplace.checkingTitle", { defaultValue: "We are checking your payment" })}</Text>
            <Text style={styles.zoneBody}>{t("marketplace.checkingBody", { defaultValue: "Please do not pay again. This usually takes a minute." })}</Text>
          </View>
        ) : pay && methods.length > 0 ? (
          <View style={styles.zoneBanner} accessibilityRole="alert">
            <Text style={styles.zoneTitle}>{t("marketplace.completePaymentTitle", { defaultValue: "Complete your payment" })}</Text>
            <Text style={styles.payTotal}>{formatMoney(order.snapshot.totals.total, order.snapshot.totals.payCurrency)}</Text>
            <Text style={styles.zoneBody}>{t("marketplace.completePaymentBody", { total: formatMoney(order.snapshot.totals.total, order.snapshot.totals.payCurrency), defaultValue: "Pay {{total}} below to place this order." })}</Text>
            {Number.isFinite(Date.parse(order.payment_deadline)) ? (
              <Text style={styles.zoneBody}>
                {t("marketplace.payBy", { time: new Date(order.payment_deadline).toLocaleString(i18n.language, { dateStyle: "medium", timeStyle: "short" }), defaultValue: "Pay by {{time}}. After that the order is released." })}
              </Text>
            ) : null}
          </View>
        ) : null}
        <OrderStatusHeader
          order={order}
          reason={
            order.fulfillment_state === "cancelled"
              ? // Only a reason that says something new: "Order cancelled." under "Cancelled" is the same thing again.
                [order.exception_reason, [...order.events].reverse().find((e) => /cancel/i.test(e.kind))?.message].find(
                  (r) => !!r && !/^\s*(this )?order( was| is)? (cancel+ed|cancelled)\.?\s*$/i.test(r),
                ) || undefined
              : undefined
          }
        />
        <SellerChatCard
          orderId={order.id}
          sellerName={(order as { seller?: { name?: string } }).seller?.name}
          photoUrl={(order as { seller?: { photoUrl?: string | null } }).seller?.photoUrl}
          meta={order.snapshot.pickupLocation}
        />
        <BookingSessionCard order={order as unknown as Parameters<typeof BookingSessionCard>[0]["order"]} />
        {itemsFirst ? items : null}
        {order.fulfillment_mode === "pickup" && (order.pickup_point_id || order.pickup_code || order.snapshot.pickupPointName) ? (
          <PickupCodeCard order={order} stage={pickupStage(order)} />
        ) : order.fulfillment_mode === "delivery_request" ? (
          <DeliveryRequestCard order={order} stage={deliveryRequestStage(order)} />
        ) : (
          <OrderPlaceCard order={order} />
        )}
        {pay && methods.length > 0 && !stickyPay && (
          <MarketplacePayStep
            methods={methods}
            amountLabel={formatMoney(order.snapshot.totals.total, order.snapshot.totals.payCurrency)}
            onlinePayment={Platform.OS === "web" ? onlinePayment : null}
            busy={busy}
            canAct
            onWidgetCompleted={() => void load()}
            onWidgetFailed={() => void load()}
            onRetry={() => void action("payment-attempts", { rail: "yookassa", gatewayMode })}
            hideOnlineCta
            onlineCreating={!(Platform.OS === "web" && onlinePayment?.confirmationToken) && busy}
            showNativePay={Platform.OS !== "web" && attempt?.rail === "yookassa"}
            onNativePay={() => void nativePay()}
          />
        )}

        <OrderTimeline order={order} />
        {itemsFirst ? null : items}
        <OrderReviewCard orderId={order.id} fulfilled={order.fulfillment_state === "fulfilled"} line={order.line} />
        {chatClosesAt ? (
          <Text style={styles.meta}>
            {t("chat.openUntil", { date: chatClosesAt.toLocaleDateString(i18n.language, { dateStyle: "medium" }), defaultValue: "Chat with the seller stays open until {{date}}." })}
          </Text>
        ) : null}
        {payFailed ? (
          <View style={styles.zoneBanner} accessibilityRole="alert">
            <Text style={styles.zoneTitle}>{t("hub.pay.didNotGoThrough", { defaultValue: "Payment did not go through" })}</Text>
            <Text style={styles.zoneBody}>{t("hub.pay.notCharged", { defaultValue: "You were not charged." })}</Text>
            <PrimaryButton label={t("hub.pay.tryAgain", { defaultValue: "Try again" })} variant="secondary" onPress={() => void nativePay()} />
          </View>
        ) : null}
        {!!error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>
              {t(`marketplace.errors.${error}`, {
                defaultValue: label("retryError", "We could not complete that step. Please try again."),
              })}
            </Text>
          </View>
        )}
        {!!order.exception_reason && (
          <Text style={styles.warn}>{label("review", "Office is reviewing this order.")}</Text>
        )}

        {!!order.digital_content && (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>{label("digitalDelivery", "Your digital purchase")}</Text>
            <Text selectable style={styles.infoValue}>
              {order.digital_content}
            </Text>
          </View>
        )}

        {order.fulfillment_state === "fulfilled" && (order.line === "mart" || order.line === "food") && order.snapshot.vendorSlug ? (
          <Button label={label("buyAgain", "Buy again")} variant="secondary" busy={busy} onPress={() => void buyAgain()} />
        ) : null}

        <ListGroup>
          {["paid", "refund_pending", "refunded"].includes(order.payment_state) ? (
            <ListRow
              title={t("receipt.view", { defaultValue: "View receipt" })}
              leading={<IconWell><DesignIcon name="receipt" size={18} color={colors.text} /></IconWell>}
              onPress={() => router.push(`/receipt/${order.line === "experts" ? "booking" : "order"}/${encodeURIComponent(order.public_id)}` as never)}
            />
          ) : null}
          <ListRow
            title={label("reportProblem", "Report a problem")}
            leading={<IconWell><DesignIcon name="support" size={18} color={colors.text} /></IconWell>}
            onPress={() => router.push({ pathname: "/support/new", params: { topic: "order", subject: order.public_id, orderId: order.id } } as never)}
          />
          {order.canCancel && order.payment_state !== "expired" ? (
            <ListRow title={label("cancel", "Cancel order")} destructive leading={<IconWell tone="danger"><DesignIcon name="x" size={18} color={colors.dangerText} /></IconWell>} onPress={() => setCancelOpen(true)} />
          ) : !["cancelled", "fulfilled", "refunded"].includes(order.fulfillment_state) && order.payment_state === "paid" ? (
            <ListRow title={label("cancel", "Cancel order")} subtitle={label("cancelNotAllowed", "The seller has already started. Report a problem if something is wrong.")} leading={<IconWell><DesignIcon name="x" size={18} color={colors.muted} /></IconWell>} chevron={false} />
          ) : null}
        </ListGroup>
        <Sheet open={cancelOpen} title={label("cancelTitle", "Cancel this order?")} onClose={() => setCancelOpen(false)}
          footer={
            <View style={{ gap: 8 }}>
              <Button size="lg" label={label("keepOrder", "Keep order")} disabled={cancelling} onPress={() => setCancelOpen(false)} />
              <Button size="lg" variant="secondary" label={label("cancel", "Cancel order")} busy={cancelling} onPress={() => void confirmCancel()} />
            </View>
          }>
          <Text style={styles.infoValue}>
            {order.payment_state === "paid"
              ? t("marketplace.cancelPaidBody", { total: formatMoney(order.snapshot.totals.total, order.snapshot.totals.payCurrency), defaultValue: "You get {{total}} back to the way you paid. It can take a few days to show." })
              : label("cancelUnpaidBody", "You have not paid, so you will not be charged.")}
          </Text>
        </Sheet>
        <OrderRequests orderId={order.id} />
        <OrderDisputeCard orderId={order.id} line={order.line} state={`${order.payment_state}:${order.fulfillment_state}`} />
        <ReferenceLine kind={t("detail.order", { defaultValue: "Order" })} value={order.public_id} />
      </View>
    </ScreenScroll>
    {stickyPay ? (
      <StickyActionBar hint={t("marketplace.payNativeNote", { defaultValue: "A secure sheet opens with your card, SBP and SberPay. Card details go straight to the payment provider." })}>
        <Button size="lg" label={`${t("marketplace.pay", { defaultValue: "Pay" })} ${formatMoney(order.snapshot.totals.total, order.snapshot.totals.payCurrency)}`} busy={busy} onPress={() => void nativePay()} />
      </StickyActionBar>
    ) : null}
    {live && !chatInline ? <StickyMessageSeller orderId={order.id} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  placedCheck: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.successSurface, alignItems: "center", justifyContent: "center", marginTop: 48 },
  placedTitle: { marginTop: 16, fontSize: 28, lineHeight: 34, fontWeight: "700", color: colors.text, textAlign: "center" },
  placedBody: { marginTop: 6, fontSize: typeSize.body, lineHeight: 22, color: colors.muted, textAlign: "center" },
  placedTimeline: { alignSelf: "stretch", marginTop: 24 },
  placedActions: { flexDirection: "row", gap: 10 },
  checkoutRoot: { flex: 1, minHeight: 0 },
  scroll: { paddingTop: 0, paddingHorizontal: 16, ...NARROW_COLUMN },
  stack: { gap: 20, paddingBottom: 16 },
  footerPad: { padding: 20 },
  loading: { fontSize: typeSize.body, color: colors.muted },
  errorBox: {
    borderRadius: radius.row,
    backgroundColor: colors.dangerSurface,
    padding: 14,
    marginBottom: 16,
  },
  errorText: { fontSize: typeSize.meta, color: colors.danger, fontWeight: "600" },
  timelineCard: { backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 8 },
  choiceHint: { marginTop: 2, fontSize: typeSize.meta, color: colors.muted },
  recapHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  summary: {
    ...ui.card,
    padding: 18,
    gap: 12,
  },
  summaryTitle: {
    fontSize: typeSize.label,
    fontWeight: "700",
    color: colors.text,
    letterSpacing: -0.2,
  },
  summaryId: { fontSize: typeSize.meta, color: colors.muted },
  summarySlot: { fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  summaryLines: { gap: 8 },
  summaryLine: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  summaryLineText: { flex: 1, fontSize: typeSize.body, color: colors.text, lineHeight: 22 },
  summaryLineAmount: {
    fontSize: typeSize.body,
    fontWeight: "600",
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  feeBlock: {
    gap: 6,
    paddingTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  feeRow: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  feeLabel: { fontSize: typeSize.meta, color: colors.muted },
  feeValue: { fontSize: typeSize.meta, color: colors.muted, fontVariant: ["tabular-nums"] },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: 12,
    paddingTop: 4,
  },
  totalLabel: { fontSize: typeSize.label, fontWeight: "700", color: colors.text },
  totalValue: {
    fontSize: typeSize.title,
    fontWeight: "700",
    color: colors.text,
    letterSpacing: -0.4,
    fontVariant: ["tabular-nums"],
  },
  statusBlock: { gap: 4 },
  statusText: { fontSize: typeSize.meta, color: colors.muted },
  section: { gap: 10 },
  sectionTitle: {
    fontSize: typeSize.headline,
    fontWeight: "700",
    color: colors.text,
    letterSpacing: -0.2,
  },
  sectionCard: {
    ...ui.card,
    padding: 16,
    gap: 4,
  },
  blockGap: { gap: 8, marginBottom: 8 },
  fieldLabel: {
    fontSize: typeSize.meta,
    fontWeight: "600",
    color: colors.text,
    marginBottom: 4,
  },
  meta: { fontSize: typeSize.meta, color: colors.muted, lineHeight: 18 },
  note: {
    fontSize: typeSize.meta,
    color: colors.muted,
    lineHeight: 18,
    marginBottom: 8,
  },
  warn: { fontSize: typeSize.meta, color: colors.primaryDeep, lineHeight: 18 },
  orderedWrap: { gap: 12, padding: 24, alignItems: "stretch" },
  orderedTitle: { fontSize: typeSize.headline, fontWeight: "700", color: colors.text, textAlign: "center" },
  orderedBody: { fontSize: typeSize.body, lineHeight: 22, color: colors.muted, textAlign: "center", marginBottom: 8 },
  resumeCard: { gap: 10, padding: 16, borderRadius: radius.card, borderWidth: 1, borderColor: colors.warningBorder, backgroundColor: colors.warningSurface },
  resumeTitle: { fontSize: typeSize.headline, fontWeight: "700", color: colors.warningText },
  resumeBody: { fontSize: typeSize.meta, lineHeight: 20, color: colors.text },
  cityNote: { padding: 14, borderRadius: radius.row, backgroundColor: colors.neutralSurface },
  zoneBanner: { gap: 8, padding: 14, borderRadius: radius.row, backgroundColor: colors.dangerSurface },
  payTotal: { fontSize: typeSize.display, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] },
  zoneTitle: { fontSize: typeSize.body, fontWeight: "700", color: colors.danger },
  zoneBody: { fontSize: typeSize.meta, lineHeight: 18, color: colors.text },
  link: { fontSize: typeSize.meta, fontWeight: "600", color: colors.primary, marginVertical: 8 },
  currencyBlock: { marginTop: 4 },
  infoBlock: {
    gap: 12,
    marginBottom: 10,
    padding: 12,
    borderRadius: radius.row,
    backgroundColor: colors.paper,
  },
  infoRow: { gap: 4 },
  infoLabel: { fontSize: typeSize.meta, fontWeight: "600", color: colors.muted },
  infoValue: { fontSize: typeSize.body, color: colors.text, lineHeight: 22 },
  choice: {
    minHeight: space.tap,
    justifyContent: "center",
    borderRadius: radius.row,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.paper,
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  choiceActive: {
    borderColor: colors.primary,
    backgroundColor: colors.heroBody,
  },
  choiceLabel: { fontSize: typeSize.label, fontWeight: "600", color: colors.text },
  choiceLabelActive: { color: colors.primary },
  eventRow: { gap: 2 },
  eventTitle: { fontSize: typeSize.label, fontWeight: "600", color: colors.text },
})
