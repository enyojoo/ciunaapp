import { CurrencyPill } from "@/components/ui/currency-pill"
import { forwardRef, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Pressable, ScrollView, StyleSheet, Text, type TextInput, useWindowDimensions, View } from "react-native"
import { AppTextInput } from "@/components/app-text-input"
import { useInputFocusRing } from "@/lib/focused-input-box"
import { useTranslation } from "react-i18next"
import {
  currenciesForReceivePicker,
  currenciesForSendPicker,
  defaultSendAmount,
  formatExchangeRateDisplay,
  isSendAmountEditing,
  sanitizeSendAmountInput,
  type SendRange,
  sendAmountForQuotePreview,
} from "@ciuna/shared"
import { CurrencyFlag } from "@/components/currency-flag"
import { SendFeeUnknown, SendQuoteNotice, quoteNoticeUnderRow, smallNote } from "@/components/send/send-quote-notice"
import { SendRateLine } from "@/components/send/send-rate-line"
import { SheetPicker } from "@/components/sheet-picker"
import type { SendQuotePreviewNotice } from "@/lib/bitbanker-quote-notice"
import { formatCardPrice, formatMoney, getCurrencyNarrowSymbol, roundMoney } from "@/lib/money"
import { findRate, quoteSend, type RateRow } from "@/lib/fx"
import type { BitbankerQuotePreview } from "@/lib/use-bitbanker-quote-preview"
import type { CurrencyRow } from "@/lib/types"
import { IconWell, ListGroup, ListRow } from "@/components/ui/list-row"
import { DesignIcon } from "@/components/ui/icon"
import { Skeleton } from "@/components/ui/skeleton"
import { RecipientAvatar } from "@/components/recipient-avatar"
import { AppText } from "@/components/ui/app-text"
import { onestFor } from "@/lib/fonts"
import { maskAccount } from "@/lib/mask-account"
import type { RecipientRow } from "@/lib/types"
import { colors, elevation, radius, space, type as typeSize } from "@/lib/theme"


function CurrencyPickerButton({
  code,
  currencies,
  onPress,
  label,
  pickerEnabled,
}: {
  code: string
  currencies: CurrencyRow[]
  onPress: () => void
  label: string
  pickerEnabled: boolean
}) {
  const row = currencies.find((c) => c.code === code)
  const inner = (
    <>
      <CurrencyFlag code={code} flagSvg={row?.flag_svg} size={20} />
      <Text style={styles.currencyCode}>{code}</Text>
      {pickerEnabled ? <Text style={styles.currencyCaret}>▾</Text> : null}
    </>
  )
  if (!pickerEnabled) {
    return (
      <View style={styles.currencyBtn} accessibilityLabel={label}>
        {inner}
      </View>
    )
  }
  return (
    <Pressable
      onPress={onPress}
      style={styles.currencyBtn}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {inner}
    </Pressable>
  )
}

const DesignSendAmountInput = forwardRef<
  TextInput,
  {
    value: string
    size: number
    placeholder: string
    onChangeText: (v: string) => void
    onBlur: () => void
    accessibilityLabel: string
  }
>(function DesignSendAmountInput(
  { value, size, placeholder, onChangeText, onBlur, accessibilityLabel },
  ref,
) {
  return (
    <AppTextInput
      ref={ref}
      value={value}
      onChangeText={onChangeText}
      onBlur={onBlur}
      keyboardType="decimal-pad"
      placeholder={placeholder}
      placeholderTextColor={colors.subtle}
      scrollEnabled={false}
      maxLength={14}
      accessibilityLabel={accessibilityLabel}
      style={[styles.dAmountDigitsInput, { fontSize: size }]}
    />
  )
})

const AMOUNT_SIZE = 36
const AMOUNT_MIN_SIZE = 14

/**
 * Currency symbol stays fixed. A long amount gets smaller so all of it shows (the row keeps its height), and only
 * scrolls when it is still too long at the smallest size.
 */
function DesignAmountRow({ symbol, digits, pill, children }: { symbol: string; digits: number; pill: ReactNode; children: (size: number) => ReactNode }) {
  const { fontScale } = useWindowDimensions()
  const [lane, setLane] = useState(0)
  // A digit is about 0.6 of the text size wide.
  const fits = lane && digits ? Math.floor(lane / (digits * 0.61 * fontScale)) : AMOUNT_SIZE
  const size = Math.max(AMOUNT_MIN_SIZE, Math.min(AMOUNT_SIZE, fits))
  return (
    <View style={styles.dRow}>
      <View style={styles.dAmountWrap}>
        {symbol ? <Text style={styles.dSymbol}>{symbol}</Text> : null}
        <View style={styles.dAmountScrollSlot} onLayout={(e) => setLane(e.nativeEvent.layout.width)}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            directionalLockEnabled
            bounces
            contentContainerStyle={styles.dAmountScrollContent}
          >
            {children(size)}
          </ScrollView>
        </View>
      </View>
      <View style={styles.dPillSlot}>{pill}</View>
    </View>
  )
}

export function SendAmountStep({
  sendAmount,
  onChangeAmount,
  sendCurrency,
  receiveCurrency,
  onChangeSendCurrency,
  onChangeReceiveCurrency,
  currencies,
  rates,
  usesBitbanker,
  bitbankerPreview,
  quoteNotice,
  quotePreviewLoading,
  bitbankerFeesConfirmed,
  quoteSendAmount,
  ratesLoading,
  range,
  limitText,
  limitShort,
  onSeeLimits,
  onRetryQuote,
  hideQuote,
  design,
  recipient,
  onOpenRecipient,
}: {
  sendAmount: string
  onChangeAmount: (v: string) => void
  sendCurrency: string
  receiveCurrency: string
  onChangeSendCurrency: (code: string) => void
  onChangeReceiveCurrency: (code: string) => void
  currencies: CurrencyRow[]
  rates: RateRow[]
  usesBitbanker?: boolean
  bitbankerPreview?: BitbankerQuotePreview | null
  quoteNotice?: SendQuotePreviewNotice | null
  quotePreviewLoading?: boolean
  /** From useBitbankerQuotePreview — do not re-derive (desk hint is not a failure). */
  bitbankerFeesConfirmed?: boolean
  /** Debounced amount for quote lines (input uses {@link sendAmount}). */
  quoteSendAmount?: string
  /** Office FX still loading — suppress false "rate unavailable" warnings. */
  ratesLoading?: boolean
  /** The smallest and largest transfer, set in Office. */
  range: SendRange
  /** Why the amount cannot be sent (a limit), or null. */
  limitText?: string | null
  /** The same reason in a few words, for the one line in the amount card. */
  limitShort?: string | null
  onSeeLimits?: () => void
  /** Ask for the fee again after it could not be confirmed. */
  onRetryQuote?: () => void
  /** Wide screens show the quote in the side column, so it is not repeated under the lanes. */
  hideQuote?: boolean
  /** Phone layout from the design system: numbers on the canvas, rate line, breakdown group, Recipient group. */
  design?: boolean
  recipient?: RecipientRow
  onOpenRecipient?: () => void
}) {
  const { t } = useTranslation("app")
  const [openSend, setOpenSend] = useState(false)
  const [openRecv, setOpenRecv] = useState(false)
  const sendAmountInputRef = useRef<TextInput>(null)
  const sendAmountFocus = useInputFocusRing()

  const focusDesignSendAmount = () => {
    sendAmountInputRef.current?.focus()
  }

  useEffect(() => {
    if (!design) return
    const id = requestAnimationFrame(() => sendAmountInputRef.current?.blur())
    return () => cancelAnimationFrame(id)
  }, [design])
  const sendable = useMemo(
    () => currenciesForSendPicker(currencies, receiveCurrency),
    [currencies, receiveCurrency],
  )
  const receivable = useMemo(
    () => currenciesForReceivePicker(currencies, sendCurrency),
    [currencies, sendCurrency],
  )
  const sendPickerEnabled = sendable.length > 1
  const receivePickerEnabled = receivable.length > 1

  const rate = findRate(rates, sendCurrency, receiveCurrency)
  const amtNum = Number(sendAmount)
  const hasSendAmount = Number.isFinite(amtNum) && amtNum > 0
  const amountForQuote = quoteSendAmount ?? sendAmount
  const amountEditing = isSendAmountEditing(amountForQuote)
  const quoteAmount = sendAmountForQuotePreview(amountForQuote, range)
  const inRange = hasSendAmount && (range.min == null || amtNum >= range.min) && (range.max == null || amtNum <= range.max)
  const limitRange = { min: range.min != null ? formatCardPrice(range.min, sendCurrency) : null, max: range.max != null ? formatCardPrice(range.max, sendCurrency) : null }
  const quoteNoticeToShow =
    quoteNotice && !quotePreviewLoading ? quoteNotice : null
  const fxQuote = quoteSend(quoteAmount, rate)
  const corridorFee = fxQuote?.feeAmount ?? 0
  const useBitbankerQuote = Boolean(usesBitbanker && bitbankerPreview && inRange)
  const processingFeeAmount = useBitbankerQuote
    ? roundMoney(bitbankerPreview!.feeAmount + bitbankerPreview!.paymentProcessingFee)
    : corridorFee
  const receiveAmount = useBitbankerQuote
    ? bitbankerPreview!.receiveAmount
    : fxQuote?.receiveAmount ?? 0
  const displayRate = useBitbankerQuote ? bitbankerPreview!.exchangeRate : fxQuote?.rate ?? 0
  const totalToPay = useBitbankerQuote
    ? bitbankerPreview!.totalAmount
    : fxQuote?.totalAmount ?? roundMoney(quoteAmount + corridorFee)
  const rateReady = Boolean(rate && displayRate > 0)
  const feesConfirmed = usesBitbanker ? Boolean(bitbankerFeesConfirmed) : true
  const bitbankerFeesIndeterminate = Boolean(
    usesBitbanker && !quoteNotice && !bitbankerPreview && quotePreviewLoading,
  )
  const awaitingBitbankerQuote = Boolean(usesBitbanker && !amountEditing && bitbankerFeesIndeterminate)
  const showRateUnavailableNotice = Boolean(
    sendCurrency &&
      receiveCurrency &&
      !ratesLoading &&
      !rateReady &&
      !amountEditing &&
      !awaitingBitbankerQuote,
  )
  const showProcessingFeeSkeleton = Boolean(usesBitbanker && inRange && !useBitbankerQuote && !quoteNoticeToShow)
  const processingFeeDisplay = (() => {
    if (showProcessingFeeSkeleton) return ""
    if (!usesBitbanker) {
      if (!rateReady) return t("send.free")
      if (processingFeeAmount > 0) return formatMoney(processingFeeAmount, sendCurrency)
      return t("send.free")
    }
    if (processingFeeAmount > 0) return formatMoney(processingFeeAmount, sendCurrency)
    return t("send.free")
  })()
  const amountPlaceholder = ""
  const sendSymbol = getCurrencyNarrowSymbol(sendCurrency)
  const recvSymbol = getCurrencyNarrowSymbol(receiveCurrency)
  const receiveDigits = roundMoney(receiveAmount).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

  const changeAmount = (raw: string) => {
    onChangeAmount(sanitizeSendAmountInput(raw))
  }

  const commitAmount = (raw: string) => {
    const cleaned = sanitizeSendAmountInput(raw)
    if (!cleaned || cleaned === ".") {
      onChangeAmount(defaultSendAmount(range))
      return
    }
    // Never change what they typed to fit a limit: the line in the card says what is wrong.
    onChangeAmount(String(Number(cleaned)))
  }

  if (design) {
    // The rate does not depend on the amount, so it stays while the field is empty.
    const lineRate = displayRate || Number(rate?.rate) || 0
    const rateLine = lineRate > 0 ? `${getCurrencyNarrowSymbol(sendCurrency)}1 = ${getCurrencyNarrowSymbol(receiveCurrency)}${formatExchangeRateDisplay(lineRate)}` : null
    const limitLine = limitRange.min && limitRange.max
        ? t("send.limitHint", { min: limitRange.min, max: limitRange.max, defaultValue: "Min {{min}} · Max {{max}} per transfer" })
        : limitRange.max
          ? t("send.limitHintMax", { max: limitRange.max, defaultValue: "Max {{max}} per transfer" })
          : limitRange.min
            ? t("send.limitHintMin", { min: limitRange.min, defaultValue: "Min {{min}} per transfer" })
            : ""
    // Never show a fee or total the provider did not confirm.
    const feeUnknown = Boolean(usesBitbanker && !useBitbankerQuote && (quoteNoticeToShow || !inRange))
    const canSwap = sendable.some((c) => c.code === receiveCurrency)
    return (
      <View style={styles.dRoot}>
        <View style={styles.dFrame}>
          <Pressable onPress={focusDesignSendAmount} style={styles.dLane} accessibilityRole="none">
            <AppText variant="meta" tone="muted">{t("send.youSendLabel", { defaultValue: "You send" })}</AppText>
            <DesignAmountRow
              symbol={sendSymbol}
              digits={sendAmount.length}
              pill={
                <CurrencyPill code={sendCurrency} currencies={currencies} enabled={sendPickerEnabled} onPress={() => setOpenSend(true)} label={t("send.youSend")} />
              }
            >
              {(size) => (
                <DesignSendAmountInput
                  ref={sendAmountInputRef}
                  value={sendAmount}
                  size={size}
                  placeholder={amountPlaceholder}
                  onChangeText={changeAmount}
                  onBlur={() => commitAmount(sendAmount)}
                  accessibilityLabel={t("send.youSend")}
                />
              )}
            </DesignAmountRow>
          </Pressable>
          <View style={styles.dDivider}>
            <View style={styles.dLine} />
            <Pressable
              onPress={() => onChangeSendCurrency(receiveCurrency)}
              disabled={!canSwap}
              accessibilityRole="button"
              accessibilityLabel={t("send.swap", { defaultValue: "Swap currencies" })}
              style={[styles.dSwap, !canSwap && { opacity: 0.4 }]}
            >
              <DesignIcon name="swap" size={18} color={colors.text} />
            </Pressable>
            <View style={styles.dLine} />
          </View>
          <View style={styles.dLane}>
            <AppText variant="meta" tone="muted">{t("send.theyGet", { defaultValue: "They get" })}</AppText>
            <DesignAmountRow
              symbol={recvSymbol}
              digits={(rateReady ? receiveDigits : "0.00").length}
              pill={
                <CurrencyPill code={receiveCurrency} currencies={currencies} enabled={receivePickerEnabled} onPress={() => setOpenRecv(true)} label={t("send.receiverGets")} />
              }
            >
              {(size) => <Text style={[styles.dAmountDigits, { fontSize: size }]}>{rateReady ? receiveDigits : "0.00"}</Text>}
            </DesignAmountRow>
            {/* One line with its space always kept: the limits, or why this amount is over them. */}
            <View style={styles.dNote} accessibilityRole={limitText ? "alert" : undefined}>
              <AppText variant="caption" tone={limitText ? "danger" : "muted"} style={[smallNote, styles.dNoteText]} accessibilityLabel={limitText ?? undefined}>
                {limitText ? limitShort ?? limitText : limitLine}
              </AppText>
              {limitText && onSeeLimits ? (
                <Pressable onPress={onSeeLimits} accessibilityRole="link" hitSlop={13}>
                  <AppText variant="caption" style={styles.dNoteLink}>{t("send.seeLimits", { defaultValue: "See limits" })}</AppText>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>

        {/* Always here, so the breakdown below never jumps: the rate, or why there is none. */}
        <SendRateLine
          updating={
            showRateUnavailableNotice && !rateLine
              ? t("send.rateUnavailable", { defaultValue: "No exchange rate for this pair." })
              : !rateLine || (usesBitbanker && quotePreviewLoading)
                ? t("send.updatingRate", { defaultValue: "Updating rate" })
                : undefined
          }
        >
          {rateLine}
        </SendRateLine>

        {hideQuote ? null : (
          <ListGroup title={t("send.breakdown", { defaultValue: "Breakdown" })}>
            <ListRow
              title={t("send.transferFee", { defaultValue: "Send fee" })}
              value={showProcessingFeeSkeleton || feeUnknown ? undefined : processingFeeDisplay}
              trailing={feeUnknown ? <SendFeeUnknown notice={quoteNoticeToShow} onRetry={onRetryQuote} /> : showProcessingFeeSkeleton ? <Skeleton width={72} height={18} /> : undefined}
              chevron={false}
            />
            <View>
              <ListRow
                title={t("send.youPayTotal", { defaultValue: "You pay in total" })}
                value={showProcessingFeeSkeleton ? undefined : feeUnknown ? t("send.totalPlusFee", { amount: formatCardPrice(hasSendAmount ? amtNum : 0, sendCurrency), defaultValue: "{{amount}} + fee" }) : formatMoney(totalToPay, sendCurrency)}
                trailing={showProcessingFeeSkeleton ? <Skeleton width={96} height={18} /> : undefined}
                chevron={false}
              />
              <View style={quoteNoticeUnderRow}>
                <SendQuoteNotice notice={quoteNoticeToShow} />
              </View>
            </View>
          </ListGroup>
        )}

        <ListGroup title={t("send.recipientLabel", { defaultValue: "Recipient" })}>
          {recipient ? (
            <ListRow
              leading={
                <RecipientAvatar
                  name={recipient.full_name}
                  currencyCode={recipient.currency || receiveCurrency}
                  size={40}
                />
              }
              title={recipient.full_name}
              subtitle={[recipient.bank_name, maskAccount(recipient.account_number)].filter(Boolean).join(" · ")}
              value={t("send.change", { defaultValue: "Change" })}
              onPress={onOpenRecipient}
              chevron={false}
            />
          ) : (
            <ListRow
              leading={
                <IconWell size={36}>
                  <DesignIcon name="user" size={22} color={colors.text} />
                </IconWell>
              }
              title={t("send.aside.choose", { defaultValue: "Choose recipient" })}
              subtitle={t("send.whoGetsMoney", { defaultValue: "Who gets the money" })}
              onPress={onOpenRecipient}
            />
          )}
        </ListGroup>

        {sendPickerEnabled ? (
          <SheetPicker
            open={openSend}
            title={t("send.youSend")}
            items={sendable}
            keyExtractor={(c) => c.code}
            labelExtractor={(c) => `${c.code}${c.name ? ` · ${c.name}` : ""}`}
            leadingExtractor={(c) => <CurrencyFlag code={c.code} flagSvg={c.flag_svg} size={20} />}
            selectedId={sendCurrency}
            onSelect={(c) => onChangeSendCurrency(c.code)}
            onClose={() => setOpenSend(false)}
          />
        ) : null}
        {receivePickerEnabled ? (
          <SheetPicker
            open={openRecv}
            title={t("send.receiverGets")}
            items={receivable}
            keyExtractor={(c) => c.code}
            labelExtractor={(c) => `${c.code}${c.name ? ` · ${c.name}` : ""}`}
            leadingExtractor={(c) => <CurrencyFlag code={c.code} flagSvg={c.flag_svg} size={20} />}
            selectedId={receiveCurrency}
            onSelect={(c) => onChangeReceiveCurrency(c.code)}
            onClose={() => setOpenRecv(false)}
          />
        ) : null}
      </View>
    )
  }

  return (
    <View style={styles.root}>
      <View style={styles.exchangeCard}>
        <View style={styles.lane}>
          <Text style={styles.laneLabel}>{t("send.youSend")}</Text>
          <View style={styles.laneRow}>
            <CurrencyPickerButton
              code={sendCurrency}
              currencies={currencies}
              onPress={() => setOpenSend(true)}
              label={t("send.youSend")}
              pickerEnabled={sendPickerEnabled}
            />
            <View style={[styles.amountField, sendAmountFocus.boxStyle]}>
              <Text style={styles.amountSymbol}>{sendSymbol}</Text>
              <AppTextInput
                value={sendAmount}
                onChangeText={changeAmount}
                onFocus={sendAmountFocus.onFocus}
                onBlur={() => {
                  sendAmountFocus.onBlur()
                  commitAmount(sendAmount)
                }}
                keyboardType="decimal-pad"
                placeholder={amountPlaceholder}
                placeholderTextColor={colors.subtle}
                style={styles.amountInput}
                maxLength={14}
              />
            </View>
          </View>
        </View>

        <View style={styles.laneDivider} />

        <View style={styles.lane}>
          <Text style={styles.laneLabel}>{t("send.receiverGets")}</Text>
          <View style={styles.laneRow}>
            <CurrencyPickerButton
              code={receiveCurrency}
              currencies={currencies}
              onPress={() => setOpenRecv(true)}
              label={t("send.receiverGets")}
              pickerEnabled={receivePickerEnabled}
            />
            <View style={[styles.amountField, styles.amountFieldReadonly]}>
              <Text style={styles.amountSymbol}>{recvSymbol}</Text>
              <Text style={styles.receiveAmount} numberOfLines={1}>
                {receiveDigits}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {limitRange ? (
        <Text style={styles.limitHint}>
          {limitRange.min && limitRange.max
            ? t("send.limitHint", { min: limitRange.min, max: limitRange.max, defaultValue: "Min {{min}} · Max {{max}} per transfer" })
            : limitRange.max
              ? t("send.limitHintMax", { max: limitRange.max, defaultValue: "Max {{max}} per transfer" })
              : t("send.limitHintMin", { min: limitRange.min, defaultValue: "Min {{min}} per transfer" })}
        </Text>
      ) : null}
      {limitText ? (
        <View style={styles.limitError} accessibilityRole="alert">
          <Text style={styles.limitErrorText}>{limitText}</Text>
          {onSeeLimits ? (
            <Pressable onPress={onSeeLimits} accessibilityRole="link" hitSlop={8} style={styles.limitLinkHit}>
              <Text style={styles.limitLink}>{t("send.seeLimits", { defaultValue: "See limits" })}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {hideQuote ? null : <View style={styles.quote}>
        {rateReady ? (
          <View style={styles.quoteRow}>
            <Text style={styles.quoteLabel}>{t("send.rate")}</Text>
            <Text style={styles.quoteValue}>
              {`1 ${sendCurrency} = ${formatExchangeRateDisplay(displayRate)} ${receiveCurrency}`}
            </Text>
          </View>
        ) : null}
        <View style={styles.quoteRow}>
          <Text style={styles.quoteLabel}>{t("send.processingFee", { defaultValue: "Processing Fee" })}</Text>
          {showProcessingFeeSkeleton ? (
            <View style={styles.feeSkeletonSlot}>
              <Skeleton rounded={7} width={92} height={16} />
            </View>
          ) : (
            <Text style={styles.quoteValue}>{processingFeeDisplay}</Text>
          )}
        </View>
        <View style={styles.quoteRow}>
          <Text style={styles.quoteLabel}>{t("send.receiverGets")}</Text>
          <Text style={styles.quoteValueStrong}>
            {rateReady ? formatMoney(receiveAmount, receiveCurrency) : formatMoney(0, receiveCurrency)}
          </Text>
        </View>
        <View style={[styles.quoteRow, styles.quoteTotalRow]}>
          <Text style={styles.totalLabel}>{t("send.totalToPay")}</Text>
          {showProcessingFeeSkeleton ? (
            <View style={styles.feeSkeletonSlot}>
              <Skeleton rounded={7} width={100} height={18} />
            </View>
          ) : (
            <Text style={styles.totalValue}>{formatMoney(totalToPay, sendCurrency)}</Text>
          )}
        </View>
        {showRateUnavailableNotice ? (
          <SendQuoteNotice notice={{ kind: "warning", messageKey: "send.rateUnavailable" }} />
        ) : null}
        {quoteNoticeToShow ? <SendQuoteNotice notice={quoteNoticeToShow} /> : null}
      </View>}

      {sendPickerEnabled ? (
        <SheetPicker
          open={openSend}
          title={t("send.youSend")}
          items={sendable}
          keyExtractor={(c) => c.code}
          labelExtractor={(c) => `${c.code}${c.name ? ` · ${c.name}` : ""}`}
          leadingExtractor={(c) => <CurrencyFlag code={c.code} flagSvg={c.flag_svg} size={20} />}
          selectedId={sendCurrency}
          onSelect={(c) => onChangeSendCurrency(c.code)}
          onClose={() => setOpenSend(false)}
        />
      ) : null}
      {receivePickerEnabled ? (
        <SheetPicker
          open={openRecv}
          title={t("send.receiverGets")}
          items={receivable}
          keyExtractor={(c) => c.code}
          labelExtractor={(c) => `${c.code}${c.name ? ` · ${c.name}` : ""}`}
          leadingExtractor={(c) => <CurrencyFlag code={c.code} flagSvg={c.flag_svg} size={20} />}
          selectedId={receiveCurrency}
          onSelect={(c) => onChangeReceiveCurrency(c.code)}
          onClose={() => setOpenRecv(false)}
        />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  dRoot: { gap: space.lg },
  dFrame: { backgroundColor: colors.surface, borderRadius: radius.card, padding: space.lg, gap: space.sm, ...elevation.raised },
  dLane: { gap: space.xs },
  dRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  dAmountWrap: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "baseline", gap: 6 },
  dAmountScrollSlot: { flex: 1, minWidth: 0, minHeight: 44, justifyContent: "center", overflow: "hidden" },
  dAmountScrollContent: { alignItems: "baseline", paddingVertical: 2 },
  dAmountDigitsInput: {
    minWidth: 48,
    fontSize: 36,
    lineHeight: 44,
    fontWeight: "normal",
    color: colors.text,
    letterSpacing: -0.5,
    paddingVertical: 0,
    paddingHorizontal: 0,
    fontFamily: onestFor("700"),
    fontVariant: ["tabular-nums"],
  },
  dPillSlot: { flexShrink: 0 },
  dSymbol: { flexShrink: 0, fontSize: 22, lineHeight: 28, fontWeight: "normal", color: colors.text, fontFamily: onestFor("700") },
  dAmountDigits: {
    flexShrink: 0,
    fontSize: 36,
    lineHeight: 44,
    fontWeight: "normal",
    color: colors.text,
    letterSpacing: -0.5,
    fontFamily: onestFor("700"),
    fontVariant: ["tabular-nums"],
  },
  dNote: { minHeight: 16, flexDirection: "row", alignItems: "center", gap: space.sm },
  dNoteText: { flexShrink: 1 },
  dNoteLink: { color: colors.primaryText, fontWeight: "700", textDecorationLine: "underline" },
  dDivider: { flexDirection: "row", alignItems: "center", gap: 12 },
  dLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dSwap: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.fill, alignItems: "center", justifyContent: "center" },
  limitHint: { marginTop: 8, fontSize: typeSize.meta, color: colors.muted },
  limitError: { marginTop: 10, padding: 12, gap: 4, borderRadius: radius.row, borderWidth: 1, borderColor: colors.dangerBorder, backgroundColor: colors.dangerSurface },
  limitErrorText: { fontSize: typeSize.meta, fontWeight: "600", color: colors.dangerText },
  limitLinkHit: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  limitLink: { fontSize: typeSize.meta, fontWeight: "700", color: colors.primaryText, textDecorationLine: "underline" },
  root: { gap: 14 },
  exchangeCard: {
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  lane: { paddingHorizontal: 14, paddingVertical: 14, gap: 10 },
  laneLabel: {
    fontSize: typeSize.caption,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.muted,
  },
  laneRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 },
  currencyBtn: {
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radius.row,
    backgroundColor: colors.paper,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  currencyCode: { fontSize: typeSize.meta, fontWeight: "700", color: colors.text },
  currencyCaret: { fontSize: typeSize.caption, color: colors.muted, marginTop: 1 },
  amountField: {
    flex: 1,
    minWidth: 150,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paper,
  },
  amountFieldReadonly: { backgroundColor: colors.paper },
  amountSymbol: {
    fontSize: typeSize.largeTitle,
    fontWeight: "700",
    color: colors.muted,
    lineHeight: 32,
  },
  amountInput: {
    flex: 1,
    minWidth: 0,
    fontSize: typeSize.largeTitle,
    fontWeight: "normal",
    fontFamily: onestFor("700"),
    color: colors.text,
    paddingVertical: 0,
    letterSpacing: -0.5,
    fontVariant: ["tabular-nums"],
  },
  receiveAmount: {
    flex: 1,
    minWidth: 0,
    fontSize: typeSize.largeTitle,
    fontWeight: "normal",
    fontFamily: onestFor("700"),
    color: colors.text,
    letterSpacing: -0.5,
    fontVariant: ["tabular-nums"],
  },
  laneDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginHorizontal: 14,
  },
  quote: {
    gap: 10,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paper,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  quoteRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  quoteLabel: { fontSize: typeSize.meta, color: colors.muted },
  quoteValue: { fontSize: typeSize.meta, fontWeight: "600", color: colors.text, textAlign: "right", flex: 1 },
  feeSkeletonSlot: { flex: 1, alignItems: "flex-end", justifyContent: "center" },
  quoteValueStrong: { fontSize: typeSize.body, fontWeight: "700", color: colors.text, textAlign: "right", flex: 1 },
  quoteTotalRow: {
    marginTop: 4,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  totalLabel: { fontSize: typeSize.body, fontWeight: "700", color: colors.text },
  totalValue: { fontSize: typeSize.body, fontWeight: "700", color: colors.primary },
})
