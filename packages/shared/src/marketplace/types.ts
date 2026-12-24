export type MarketplaceLine = "food" | "mart" | "experts"
export type FulfillmentMode =
  "delivery" | "pickup" | "delivery_request" | "digital" | "online_appointment" | "in_person_appointment"
/** A pickup point as the buyer sees it at checkout. Availability of slots is not part of the quote; it comes from the pickup-slots endpoint. */
export interface PickupPointInfo {
  id: string
  name: string
  address: string
  note?: string
  /** Opening hours as one line: the seller's own text, or the weekly hours written out. */
  hoursText?: string
  /** True when the point has weekly hours, so the buyer must choose a time. */
  slotsRequired: boolean
  /** IANA zone the point's times are in. */
  timeZone: string
}
export type DeliveryWindow = "any" | "morning" | "afternoon" | "evening"
export const DELIVERY_WINDOWS: DeliveryWindow[] = ["any", "morning", "afternoon", "evening"]
/** What the seller recorded for a delivery request. */
export interface DeliveryArrangement {
  carrier: string
  feeAmount?: number | null
  feeCurrency?: string | null
  etaText?: string | null
  trackingUrl?: string | null
  trackingRef?: string | null
  note?: string | null
  arrangedAt: string
  updatedAt: string
}
/** One group of choices on a product ("Size", "Extras"). `priceDelta` is added to the unit price, in the product currency. */
export interface ProductOptionGroup {
  id: string
  name: string
  required: boolean
  /** How many choices may be picked (1 = single choice). */
  max: number
  choices: { id: string; name: string; priceDelta: number; available: boolean }[]
}
export interface OptionSelection {
  groupId: string
  choiceIds: string[]
}
/** The picks as they were when priced; kept on the order. */
export interface SelectedOption {
  groupId: string
  groupName: string
  choices: { id: string; name: string; priceDelta: number }[]
}
export type PurchaseSource =
  | { kind: "cart"; cartId: string }
  | { kind: "product"; hubProductId: string; fundedAmount?: number; options?: OptionSelection[] }
  | { kind: "expert"; expertServiceSlotId: string }
export type MarketplacePaymentState =
  "awaiting_payment" | "processing" | "paid" | "expired" | "refund_pending" | "refunded"
export type MarketplaceFulfillmentState =
  "awaiting_payment" | "awaiting_acceptance" | "accepted" | "in_progress" | "fulfilled" | "cancelled"
export interface MarketplaceField {
  key: string
  label: string
  type: "text" | "textarea" | "number" | "url" | "select"
  required?: boolean
  options?: { value: string; label: string }[]
}
export interface MarketplaceMethod {
  id: string
  rail: "manual" | "yookassa"
  name: string
  currency: string
  instructions: Record<string, unknown>
}
export interface MarketplaceZone {
  id: string
  city: string
  district: string
  fee: number
  currency: string
  /** Typical delivery time for this area, when the seller has set one. */
  etaMinutes?: number
}
export interface MarketplaceLineItem {
  id: string
  productId?: string
  title: string
  quantity: number
  unitPrice: number
  feePercent: number
  fields: MarketplaceField[]
  /** Present when the customer picked options; `unitPrice` already includes them. */
  options?: SelectedOption[]
}
export interface MarketplaceTotals {
  productCurrency: string
  payCurrency: string
  subtotal: number
  marketplaceFee: number
  deliveryFee: number
  exchangeRate: number
  convertedSubtotal: number
  corridorFee: number
  total: number
}
export interface MarketplacePreviewInput {
  source: PurchaseSource
  payCurrency?: string
  fulfillmentMode?: FulfillmentMode
  deliveryZoneId?: string
  /** Pickup: the chosen point (optional when the store has one) and the start of the chosen slot (ISO, UTC). */
  pickupPointId?: string
  pickupSlotStart?: string
}
export interface MarketplaceQuote {
  id: string
  expiresAt: string
  source: PurchaseSource
  line: MarketplaceLine
  title: string
  lines: MarketplaceLineItem[]
  totals: MarketplaceTotals
  modes: FulfillmentMode[]
  fulfillmentMode: FulfillmentMode
  zones: MarketplaceZone[]
  deliveryZoneId?: string
  requirePhone: boolean
  methods: MarketplaceMethod[]
  payCurrencies: string[]
  instructions: string
  pickupLocation?: string
  pickupHours?: string
  /** Slug of the store the products belong to (the pickup-slots endpoint is addressed by it). */
  vendorSlug?: string
  /** Pickup points of the store, and the one chosen. Present for physical products. */
  pickupPoints?: PickupPointInfo[]
  pickupPointId?: string
  pickupPointName?: string
  pickupSlotStart?: string
  pickupSlotEnd?: string
  pickupTimeZone?: string
  fulfillmentNotes?: string
  slotStart?: string
  slotEnd?: string
  timezone?: string
  checkoutReady: boolean
  fulfillmentMinutes?: number
  /** Cities the store arranges delivery requests in (shown above the address). */
  serviceCities?: string[]
  /** The expert's city, for an in-person appointment. */
  meetingCity?: string
  /** Store minimum for delivery orders, when set in the product currency. `met` is false while the subtotal is below it. */
  minOrder?: { amount: number; currency: string; met: boolean }
  /** Present while the store has hours and is closed: checkout is blocked until it opens. */
  storeClosed?: { opensAt?: { day: string; time: string }; paused?: true }
}
export interface MarketplaceSubmit {
  quoteId: string
  idempotencyKey: string
  rail: "manual" | "yookassa"
  paymentMethodId?: string
  contactName: string
  contactPhone?: string
  deliveryAddressLine?: string
  deliveryAddressId?: string
  /** Delivery request: when the buyer would like the delivery, and a note for the seller and carrier. */
  deliveryWindow?: DeliveryWindow
  deliveryNote?: string
  note?: string
  lineFormAnswers?: Record<string, Record<string, unknown>>
  gatewayMode?: "embedded" | "native"
}
export interface MarketplaceAttempt {
  id: string
  rail: "manual" | "yookassa"
  state: string
  confirmation_mode: "embedded" | "native"
  confirmation_token?: string | null
  confirmation_url?: string | null
  native_payment_type?: string | null
  instructions: Record<string, unknown>
  proof_path?: string | null
}
export interface MarketplaceOrder {
  id: string
  transaction_id: string
  public_id: string
  line: MarketplaceLine
  payment_state: MarketplacePaymentState
  fulfillment_state: MarketplaceFulfillmentState
  fulfillment_mode: FulfillmentMode
  payment_deadline: string
  snapshot: MarketplaceQuote & {
    contactName: string
    contactPhone?: string
    contactEmail: string
    deliveryAddressLine?: string
    deliveryWindow?: DeliveryWindow
    deliveryNote?: string
    note?: string
  }
  /** Pickup: the code the buyer shows the seller. Only the buyer and Office are sent it. */
  pickup_code?: string | null
  pickup_point_id?: string | null
  pickup_slot_start?: string | null
  pickup_slot_end?: string | null
  /** Pickup: the store keeps a ready order until then. Absent when the store states no limit. */
  collectUntil?: string | null
  /** Delivery request: what the seller arranged, once they have. */
  delivery?: DeliveryArrangement | null
  exception_reason?: string | null
  digital_content?: string | null
  assigned_to?: string | null
  owner_team: string
  created_at: string
  attempts: MarketplaceAttempt[]
  events: { id: string; kind: string; created_at: string; message: string }[]
  canCancel: boolean
  /** Name of the payment method the customer chose (from the quote), when known. */
  paymentMethodName?: string | null
  /** Product photo per line, by product id. Lines without a photo are absent. */
  lineImages?: Record<string, string>
  /** The refund for this order once one exists. */
  refund?: { amount: number; currency: string; state: "pending" | "completed"; createdAt: string; completedAt?: string | null } | null
  nextAction: "pay" | "checking" | "review" | "track" | "refund" | "none"
}
