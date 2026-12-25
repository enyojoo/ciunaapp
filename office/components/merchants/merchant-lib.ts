import { officeFetch } from "@/lib/api-client"
import { intlLocale, t } from "@/lib/i18n"

export const ERROR_TEXT: Record<string, string> = {
  DOCUMENTS_NOT_APPROVED: "Approve every document before approving the merchant.",
  REASON_REQUIRED: "A reason is required.",
  NEEDS_OTHER_REVIEWER: "Someone else has to make this decision.",
  RULE_VALUE_INVALID: "Check the numbers: one of them is outside what this rule can use.",
  REFERENCE_FORMAT_INVALID: "The reference must contain {order}.",
  NOT_YOURSELF: "You cannot do this on your own account.",
  TRANSFER_NOT_FOUND: "This transfer no longer exists.",
  NOT_A_TRANSFER: "Only a transfer can be put on hold.",
  HOLDS_UNAVAILABLE: "Holds are not available on this database yet.",
  NOTE_REQUIRED: "Write a note first.",
  MERCHANT_STATUS_NOT_ALLOWED: "This merchant is not in a state that allows that action.",
  NO_OPEN_APPLICATION: "There is no open application to decide on.",
  DOCUMENT_NOT_FOUND: "Document not found.",
  COUNTRY_INVALID: "Country must be * or a 2-letter code.",
  TYPE_INVALID: "Merchant type must be store, expert or *.",
  TIER_INVALID: "Tier must be 1 or 2.",
  REQUIREMENTS_INVALID: "Requirements are invalid.",
  NOTHING_TO_UPDATE: "Nothing to update.",
  DATABASE_ERROR: "Something went wrong on our side. Try again.",
  FORBIDDEN: "Your role can't do that.",
  CLAIMED_BY_OTHER: "Someone else already claimed this.",
  NOT_FOUND: "This item is no longer in the queue.",
  QUEUES_NOT_AVAILABLE: "Queues are not set up on this environment yet.",
  VIEWS_NOT_AVAILABLE: "Saved views are not set up on this environment yet.",
  TOO_MANY_VIEWS: "You have too many saved views here. Delete one first.",
  VIEW_NAME_INVALID: "Give the view a name of up to 60 characters.",
  VIEW_NOT_FOUND: "That view no longer exists.",
  LISTING_NOT_FOUND: "Listing not found.",
  LISTING_NOT_IN_REVIEW: "This listing is no longer in review.",
  REASON_TEMPLATE_REQUIRED: "Choose a reason.",
  SLA_INVALID: "That target is not valid.",
  UNAUTHORIZED: "Your session expired. Sign in again.",
  SUPPORT_NOT_FOUND: "This request no longer exists.",
  SUPPORT_CLOSED: "This request was resolved too long ago to reopen.",
  MESSAGE_EMPTY: "Write a reply first.",
  MESSAGE_TOO_LONG: "Replies are limited to 4000 characters.",
  DELETION_NOT_PENDING: "This account is not waiting to be deleted.",
  LIMIT_LEVEL_INVALID: "Choose level 1, 2 or 3.",
  LIMIT_CURRENCY_INVALID: "Use a three-letter currency code, for example RUB.",
  POINT_NAME_REQUIRED: "Enter a name for the point.",
  POINT_ADDRESS_REQUIRED: "Enter an address (at least 3 characters).",
  POINT_NAME_TAKEN: "This merchant already has a point with that name.",
  POINT_NOT_FOUND: "This pickup point no longer exists.",
  POINT_TIMEZONE_INVALID: "That time zone is not valid.",
  POINT_SLOT_INVALID: "Slot length must be 15, 30 or 60 minutes.",
  POINT_PREP_INVALID: "Prep time must be 0 to 1440 minutes.",
  POINT_DAYS_INVALID: "Days ahead must be 1 to 14.",
  POINT_CAPACITY_INVALID: "Per slot must be 1 to 50.",
  POINT_SORT_INVALID: "Order must be 0 to 1000.",
  POINT_ACTIVE_INVALID: "Active must be on or off.",
  TOO_MANY_POINTS: "This merchant already has the maximum number of pickup points.",
  HOURS_INVALID: "Weekly hours are not valid. Use HH:MM, with opening before closing.",
  HOURS_OVERLAP: "Two time ranges on the same day overlap.",
  STORE_ONLY: "This merchant has no store, so it has no pickup points.",
  ENABLED_REQUIRED: "Choose on or off.",
  RANGE_INVALID: "The date range is not valid.",
  FEATURE_NOT_ENABLED: "This is not switched on yet: its database update has not been run.",
  UNAVAILABLE: "The service is unavailable. Try again shortly.",
  ORDER_NOT_FOUND: "Order not found.",
  ALREADY_EXISTS: "That name or ID is already in the list.",
  CITY_NAME_INVALID: "City names must be 2 to 60 characters.",
  CITY_NOT_FOUND: "This city is no longer in the list.",
  CATEGORY_NAME_REQUIRED: "Enter the English name.",
  CATEGORY_NAME_INVALID: "Category names are limited to 60 characters.",
  CATEGORY_ID_INVALID: "The ID must be up to 40 characters: lowercase letters, numbers and hyphens.",
  CATEGORY_NOT_FOUND: "This category is no longer in the list.",
  LAST_CATEGORY: "This is the last category in use in this list. Add or restore another before retiring it.",
  SORT_INVALID: "Order must be a whole number from 0 to 99999.",
  TITLE_REQUIRED: "Enter an English title. Titles are limited to 80 characters.",
  BODY_REQUIRED: "Enter an English message. Messages are limited to 240 characters.",
  LANGUAGE_INVALID: "Choose a supported language.",
  INVALID_IDEMPOTENCY_KEY: "Reload the page and try again.",
  RATE_LIMITED: "Too many attempts. Wait a few minutes and try again.",
  BROADCAST_LIMIT: "3 announcements have already been sent in the last 24 hours. Try again later.",
  NO_RECIPIENTS: "No customer in this audience has announcements on with a phone to notify.",
  BROADCAST_NOT_FOUND: "Announcement not found.",
  BROADCAST_NOT_OPEN: "This announcement has already finished or been cancelled.",
  REFUND_AMOUNT_INVALID: "Enter an amount with at most two decimals. Zero is allowed only when cancelling.",
  REFUND_EXCEEDS_PAID: "That is more than is left to refund on this order.",
  PAYMENT_NOT_RECEIVED: "No payment has been received for this order.",
  INVALID_TRANSITION: "This has already moved on. Refresh and check its state.",
  IDEMPOTENCY_CONFLICT: "This refund request was already used with a different amount. Reload the order.",
  PROVIDER_REFUNDS_DISABLED: "Refunds through YooKassa are switched off.",
  PROVIDER_REFUND_UNSUPPORTED: "This payment cannot be refunded through YooKassa. Return the money by hand.",
  PROVIDER_REFUND_FAILED: "YooKassa did not accept the refund. The refund stays pending.",
  REFUND_DECLINED: "YooKassa declined the refund.",
  REFUND_MISMATCH: "YooKassa returned a refund that does not match. Check it in YooKassa.",
  NOT_A_BOOKING: "This order is not a booking.",
  SLOT_UNAVAILABLE: "That time is no longer available.",
  DISPUTE_NOT_FOUND: "Dispute not found.",
  DISPUTE_NOT_OPEN: "This dispute has already been closed.",
  RESOLUTION_REQUIRED: "Write a resolution of at least 5 characters.",
  SECOND_PERSON_REQUIRED: "Someone else has to decide this change.",
  NOT_YOUR_REQUEST: "Only the person who asked for this change can cancel it.",
  REQUEST_NOT_PENDING: "This change has already been decided.",
  REQUEST_NOT_FOUND: "Change request not found.",
  CURRENCY_INVALID: "Check the currency code, name and symbol.",
  CURRENCY_NOT_FOUND: "Currency not found.",
  RATE_INVALID: "Every rate must be above zero.",
  RATES_REQUIRED: "There are no rates to save.",
  STATUS_INVALID: "That status is not valid.",
  FEE_TYPE_INVALID: "Fee type is invalid.",
  AMOUNT_INVALID: "The amount is invalid.",
  PAYMENT_METHOD_INVALID: "Enter the currency, type and name.",
  PAYMENT_METHOD_IN_USE: "Orders already use this payment method. Deactivate it instead.",
  PAYMENT_METHOD_NOT_FOUND: "Payment method not found.",
  FILE_TYPE_INVALID: "Only SVG, PNG and JPEG files are allowed.",
  FILE_TOO_LARGE: "The file must be under 5 MB.",
  SETTING_VALUE_INVALID: "One of the values is not allowed.",
  SLIDES_INVALID: "The slides are not valid.",
  SLIDE_TEXT_REQUIRED: "Every active slide needs an English headline and line.",
  SLIDE_LINK_INVALID: "A link must start with / (an app path such as /referrals).",
  USER_NOT_FOUND: "User not found.",
  LIMIT_OUTSIDE_BANK: "The bank takes 1,000 to 500,000 RUB in one SBP payment. Set the minimum and maximum inside that.",
  LIMIT_AMOUNT_INVALID: "Amounts must be positive numbers, and the maximum cannot be below the minimum.",
}

export function errorText(code?: string | null): string {
  if (!code) return t("Something went wrong. Try again.")
  return ERROR_TEXT[code] ? t(ERROR_TEXT[code]) : t("Request failed ({code}).", { code })
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string; code?: string; details?: Record<string, any> }

export async function api<T = any>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const res = await officeFetch(path, init)
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      const code: string | undefined = body?.errorCode || (res.status === 403 ? "FORBIDDEN" : res.status === 401 ? "UNAUTHORIZED" : undefined)
      return { ok: false, error: errorText(code), code, details: body?.details }
    }
    return { ok: true, data: body as T }
  } catch {
    return { ok: false, error: t("Network error. Try again.") }
  }
}

export function jsonBody(method: string, body: unknown): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return "-"
  const d = new Date(iso)
  if (isNaN(d.getTime())) return "-"
  const date = d.toLocaleDateString(intlLocale("en-US"), { month: "short", day: "numeric", year: "numeric" })
  const time = d.toLocaleTimeString(intlLocale("en-US"), { hour: "numeric", minute: "2-digit" })
  return `${date} • ${time}`
}

export function formatDate(iso?: string | null): string {
  if (!iso) return "-"
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso)
  if (isNaN(d.getTime())) return "-"
  return d.toLocaleDateString(intlLocale("en-US"), { month: "short", day: "numeric", year: "numeric" })
}

export interface MerchantRow {
  id: string
  type: "store" | "expert"
  slug: string
  display_name: string
  legal_name?: string | null
  country: string
  operating_country: string
  languages?: string[]
  status: string
  kyb_tier: number
  contact_email?: string | null
  contact_phone?: string | null
  website?: string | null
  service_cities?: string[] | null
  /** List only: what they sell, where they serve and paid orders in 30 days. Null when it cannot be read. */
  lines?: string[]
  cities?: string[] | null
  orders_30d?: number | null
  owner_team?: string
  rejection_reason?: string | null
  office_managed: boolean
  submitted_at: string | null
  approved_at: string | null
  created_at: string
  /** Owner of the open application (queue views). */
  owner?: { id: string; name: string | null; email: string | null; claimed_at: string | null; mine: boolean } | null
  sla?: { limit_hours: number; business?: boolean; waited_hours: number; over_by_hours: number | null; breached: boolean } | null
}

export const REJECTION_TEMPLATES = [
  "Documents are unreadable. Upload clear photos.",
  "Name on documents doesn't match the business name.",
  "We can't verify this business type yet.",
  "Missing required documents.",
]
