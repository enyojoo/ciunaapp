export { BRAND } from "./constants/brand"
export { HUB_ASSETS_BUCKET, PAYMENT_QR_CODES_BUCKET } from "./constants/storage-buckets"
export {
  APP_URLS,
  LOCAL_URLS,
  resolveApiUrl,
  resolveAppUrl,
  resolveOfficeUrl,
  resolveSellerUrl,
  joinApiPath,
} from "./constants/urls"
export { pickSupportedLanguage, type DeviceLocale } from "./locale/pick-language"
export { COMMUNITY_IDS, MAX_STORE_COMMUNITIES, cleanCommunities, isCommunityId, type CommunityId } from "./hub/communities"
export { areaMatches, vendorServesCity, vendorServesCommunity } from "./hub/filters"
export { rankStores, servesAnyCommunity, splitForDiscovery } from "./hub/recommend"
export { RU_CITIES, RU_POPULAR_CITIES, normalizeRuCity, ruCityLabel, sameCity, searchRuCities, type RuCity } from "./geo/ru-cities"
export { roundMoney } from "./money/round"
export { REGION_PACKS, DEFAULT_REGION, LIVE_REGIONS, formatPhone, type RegionCode } from "./region/region-pack"
export { formatMoneyDisplay, currencySymbol, setMoneyLanguage, type FormatMoneyOptions } from "./money/format-money"
export { formatExchangeRateDisplay } from "./money/format-exchange-rate"
export {
  bankSendRange,
  defaultSendAmount,
  isSendAmountEditing,
  sanitizeSendAmountInput,
  bitbankerQuotePreviewAmount,
  sendAmountForQuotePreview,
  MIN_RUB_SEND_AMOUNT,
  SBP_LIMITS,
  sendRange,
  type SendRange,
} from "./money/send-amount-limits"
export {
  applyReceiveCurrencyChange,
  applySendCurrencyChange,
  currenciesForReceivePicker,
  currenciesForSendPicker,
  defaultReceiveCurrency,
  defaultSendCurrency,
  ensureValidReceiveCurrency,
  initialSendReceivePair,
  type SendCurrencyOption,
} from "./money/send-currency-rules"
export { REFERRAL_SHARE } from "./constants/referral-share"
export {
  sumCompletedVolumeInBaseCurrency,
  isReferralPayoutMirrorReference,
  REFERRAL_PAYOUT_REFERENCE_PREFIX,
  type CompletedVolumeExchangeRate,
  type CompletedVolumeTransaction,
} from "./volume/completed-volume"
export {
  hubCategorySlugForLine,
  categoryMatchesSlugForLine,
  resolveTransactionListLine,
  transactionLinePrimaryBadge,
  transactionListLineIconKind,
  type TransactionListLine,
  type TransactionListLineIconKind,
} from "./transaction-display"
export { cn } from "./utils/cn"
export { normalizePublicSlug, isUuidLike } from "./utils/public-slug"
export { BrandLogo } from "./components/BrandLogo"
export type { BrandLogoProps } from "./components/BrandLogo"
export {
  normalizedHubServiceLineSlug,
  findHubServiceLineBySlug,
  hubServiceLineTileCopy,
  hubServiceLineShellLabels,
  hubServiceLineState,
  type HubServiceLineRow,
  type HubServiceLineGridKind,
  type HubServiceLineCopyInput,
} from "./hub/service-lines"
export { EXPERT_MAIN_CATEGORIES, isExpertMainCategoryId, type ExpertMainCategoryId } from "./hub/expert-main-categories"
export { HUB_PRODUCT_MAIN_CATEGORIES, isHubProductMainCategory, type HubProductLine, type HubProductMainCategoryId } from "./hub/product-main-categories"
export * from "./types"
export * from "./marketplace/types"
export { marketplaceTotals, marketplaceDeadline } from "./marketplace/pricing"
export { CARRIER_GUIDE_DEFAULTS, GUIDE_KEYS, GUIDE_LANGS, GUIDE_MAX_LENGTH, guideText, cleanGuideOverrides, applyGuidePatch, type GuideLang, type GuideOverrides } from "./marketplace/carrier-guides"
export { formatSlaDuration, fulfillmentModeI18nKey, catalogFulfillmentCueKey } from "./marketplace/fulfillment-labels"
export {
  SEND_QUOTE_ERROR_CODE,
  i18nKeyForSendQuoteErrorCode,
  i18nKeyForSendQuoteErrorMessage,
  type SendQuoteErrorCode,
} from "./bitbanker/send-quote-errors"
export {
  BITBANKER_QUOTE_PREVIEW_DEBOUNCE_MS,
  bitbankerQuotePreviewMatchesInput,
  type BitbankerQuotePreviewShape,
} from "./bitbanker/quote-preview-match"
export { isBitbankerSendVerificationGateEnabled } from "./bitbanker/send-verification-gate"
export {
  BITBANKER_KYC_LINK_TTL_MS,
  parseBitbankerKycBridgeError,
  type BitbankerKycBridgeErrorCode,
  type BitbankerKycSessionStatus,
} from "./bitbanker/kyc-bridge"
export {
  validateBitbankerVerificationInput,
  parseFlexibleDate,
  formatBitbankerDate,
  normalizeBitbankerPhone,
  isCyrillicPersonName,
  isRussianPassportCountry,
  type BitbankerVerificationFormInput,
  type BitbankerVerificationField,
  type BitbankerVerificationErrorCode,
  type BitbankerPartnerClientPayload,
} from "./bitbanker/verification-validation"
// React hook: import from `@ciuna/shared/marketplace/use-checkout` (not this barrel).
// The API middleware imports this package and must not pull React Client Components.
export {
  NOT_COLLECTED_GRACE_MINUTES,
  groupSlotsByDay,
  dayHasFreeSlot,
  nextFreeDay,
  dateKeyInZone,
  formatSlotTime,
  zonesDiffer,
  mapsUrl,
  safeTrackingUrl,
  pickupNeedsSlot,
  isSlotError,
  isPointError,
  pickupStage,
  deliveryRequestStage,
  deliveryStage,
  storeFulfilmentKind,
  DELIVERY_WINDOW_HOURS,
  type PickupSlot,
  type SlotDay,
  type PickupStage,
  type DeliveryRequestStage,
  type StoreFulfilmentKind,
} from "./marketplace/fulfilment"

export { orderLadder, hasPreparingStep, type Ladder, type LadderAction, type LadderInput, type BoardColumn } from "./marketplace/stages"
export { MOBILE_MONEY, isMobileMoneyNetwork, isMobileMoneyNumber } from "./region/mobile-money"
