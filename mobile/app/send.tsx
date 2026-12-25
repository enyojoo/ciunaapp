import { useCallback, useEffect, useRef, useState } from "react"
import { limitMessage, limitShortMessage } from "@/lib/limit-message"
import { checkAmount, limitRange, type CurrentLimit } from "@/lib/limit-check"
import { authJson } from "@/lib/social-api"
import { useCachedQuery } from "@/lib/use-cached-query"
import { formatMoney as formatMoneyText, formatCardPrice } from "@/lib/money"
import { SendDesktopFrame, SendQuoteAside, SendStepper } from "@/components/send/send-desktop"
import { maskAccount } from "@/lib/mask-account"
import { useResponsiveLayout } from "@/lib/responsive-layout"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import { useRouter, useLocalSearchParams } from "expo-router"
import { useTranslation } from "react-i18next"
import {
  applyReceiveCurrencyChange,
  applySendCurrencyChange,
  ensureValidReceiveCurrency,
  hubServiceLineShellLabels,
  defaultSendAmount,
  initialSendReceivePair,
  sendAmountForQuotePreview,
  i18nKeyForSendQuoteErrorCode,
} from "@ciuna/shared"
import { Icon } from "@/components/ui/icon"
import { HubLinePageShell } from "@/components/hub-line-page-shell"
import { SendAmountStep } from "@/components/send/send-amount-step"
import { SendRecipientStep } from "@/components/send/send-recipient-step"
import { SendStepProgress, type SendFlowStep } from "@/components/send/send-step-progress"
import { PrimaryButton } from "@/components/primary-button"
import { Screen } from "@/components/screen"
import { RecipientSheet } from "@/components/send/recipient-sheet"
import { SendReviewDesign } from "@/components/send/send-review-design"
import { SbpPaySheet } from "@/components/send/sbp-pay-sheet"
import { Sheet } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { NavBar } from "@/components/ui/nav-bar"
import { Skeleton } from "@/components/ui/skeleton"
import { StickyActionBar } from "@/components/ui/sticky-action-bar"
import { useToast } from "@/components/toast-provider"
import { useHubServiceLine } from "@/lib/use-hub-service-line"
import { fetchWithAuth } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { findRate, quoteSend } from "@/lib/fx"
import { roundMoney } from "@/lib/money"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { useFx } from "@/lib/use-fx"
import { useRecipients } from "@/lib/use-recipients"
import { useBitbankerEligibility } from "@/lib/use-bitbanker-eligibility"
import { useDebouncedValue } from "@/lib/use-debounced-value"
import { useBitbankerQuotePreview } from "@/lib/use-bitbanker-quote-preview"
import { seedTransactionCache } from "@/lib/use-transaction"
import { useSendPaymentMethods } from "@/lib/use-send-payment-methods"
import { isSendVerificationGateEnabled } from "@/lib/send-verification-gate"
import { usePublicFlags } from "@/lib/use-public-flags"
import type { CombinedTransaction } from "@/lib/types"
import { colors, radius, space, type as typeSize } from "@/lib/theme"

type BitbankerPayment = {
  amount: number
  link: string | null
  qrData: string | null
}

export default function SendScreen() {
  const { t, i18n } = useTranslation("app")
  const router = useRouter()
  const sendLine = useHubServiceLine("send")
  const labels = hubServiceLineShellLabels(
    "send",
    sendLine,
    t,
    t("hub.serviceLineTiles.send.title", { defaultValue: "Send Money" }),
    i18n.language,
  )
  const backAria = t("hub.backToHub", { defaultValue: "Back to Hub" })
  const { currencies, rates, loading: fxLoading, reload: reloadFx } = useFx()
  useFocusRevalidate(reloadFx)
  const { user, profile } = useAuth()
  const { isWeb, mode } = useResponsiveLayout()
  const desktop = isWeb && mode === "desktop"
  const [panelOpen, setPanelOpen] = useState(false)
  const { data: eligibility, revalidateFromPartner } = useBitbankerEligibility(user?.id)
  useFocusRevalidate(() => void revalidateFromPartner())
  const { data: flags } = usePublicFlags()
  const maintenance = Boolean(flags?.maintenanceMode)
  const params = useLocalSearchParams<{ from?: string; to?: string; amount?: string; recipient?: string }>()
  const [step, setStep] = useState<SendFlowStep>("amount")
  const [sendAmount, setSendAmount] = useState("")
  const [sendCurrency, setSendCurrency] = useState("")
  const [receiveCurrency, setReceiveCurrency] = useState("")
  const { data: recipientsData, mutate: mutateRecipients } = useRecipients(user?.id)
  const recipients = recipientsData || []
  const [recipientId, setRecipientId] = useState<string | null>(null)
  const { showError } = useToast()
  const [busy, setBusy] = useState(false)
  const { methods: sendMethods, loading: sendMethodsLoading } = useSendPaymentMethods(sendCurrency)
  const [bitbankerPayment, setBitbankerPayment] = useState<BitbankerPayment | null>(null)
  /** The open SBP request: its sheet is up until the bank reports the payment or the customer chooses to pay later. */
  const [sbpPay, setSbpPay] = useState<{ id: string; amount: number } | null>(null)
  /** Three unpaid requests in a row: the next unpaid one would get SBP blocked at the bank, so we ask first. */
  const [lastChanceOpen, setLastChanceOpen] = useState(false)
  const { data: limitState } = useCachedQuery<{ current: CurrentLimit | null }>(user ? `ciuna_limits_${user.id}` : null, () => authJson<{ current: CurrentLimit | null }>("/api/limits"), { ttlMs: 60_000 })
  const prevSendCurrencyRef = useRef("")
  // The smallest and largest transfer, set in Office. Everything on the amount step follows it.
  const range = limitRange(limitState?.current, sendCurrency)
  const startAmount = defaultSendAmount(range)
  /** The amount Send filled in itself: it follows the limits until the customer types their own. */
  const filledAmountRef = useRef("")

  useEffect(() => {
    if (currencies.length === 0) return
    if (!sendCurrency && !receiveCurrency) {
      // Repeat transfer: the detail screen passes the earlier currency pair, amount and recipient.
      if (params.from && params.to && currencies.some((c) => c.code === params.from)) {
        prevSendCurrencyRef.current = String(params.from)
        setSendCurrency(String(params.from))
        setReceiveCurrency(String(params.to))
        if (Number(params.amount) > 0) {
          setSendAmount(String(Number(params.amount)))
        }
        if (params.recipient) setRecipientId(String(params.recipient))
        return
      }
      const pair = initialSendReceivePair(currencies, profile?.base_currency)
      if (pair) {
        prevSendCurrencyRef.current = pair.sendCurrency
        setSendCurrency(pair.sendCurrency)
        setReceiveCurrency(pair.receiveCurrency)
      }
      return
    }
    if (sendCurrency && receiveCurrency) {
      const fixed = ensureValidReceiveCurrency(currencies, sendCurrency, receiveCurrency)
      if (fixed !== receiveCurrency) setReceiveCurrency(fixed)
    }
  }, [currencies, profile?.base_currency, sendCurrency, receiveCurrency])

  const handleSendCurrencyChange = useCallback(
    (code: string) => {
      const next = applySendCurrencyChange(currencies, code, receiveCurrency)
      setSendCurrency(next.sendCurrency)
      setReceiveCurrency(next.receiveCurrency)
    },
    [currencies, receiveCurrency],
  )

  const handleReceiveCurrencyChange = useCallback(
    (code: string) => {
      const next = applyReceiveCurrencyChange(currencies, sendCurrency, code)
      setSendCurrency(next.sendCurrency)
      setReceiveCurrency(next.receiveCurrency)
    },
    [currencies, sendCurrency],
  )

  const quoteSendAmount = useDebouncedValue(sendAmount, 300)
  const rate = findRate(rates, sendCurrency, receiveCurrency)
  const quote = quoteSend(sendAmountForQuotePreview(quoteSendAmount, range), rate)
  const selected = recipients.find((r) => r.id === recipientId)

  const defaultMethod = sendMethods.find((m) => m.isDefault) || sendMethods[0]
  const usesBitbanker =
    sendCurrency === "RUB" && String(defaultMethod?.provider || "").toLowerCase() === "bitbanker"
  /** RUB send: assume Bitbanker pricing until payment methods finish loading (avoids “Free” flash). */
  const bitbankerLiveFees =
    usesBitbanker || (sendCurrency === "RUB" && sendMethodsLoading)

  const sendNum = Number(sendAmount)
  const hasAmount = Number.isFinite(sendNum) && sendNum > 0

  const bitbankerQuotePreviewActive = Boolean(
    bitbankerLiveFees && user?.id && sendCurrency && receiveCurrency,
  )

  const {
    preview: bitbankerPreview,
    notice: quoteNotice,
    loading: quotePreviewLoading,
    feesConfirmed,
    retry: retryQuote,
  } = useBitbankerQuotePreview({
    enabled: bitbankerQuotePreviewActive,
    sendAmount: quoteSendAmount,
    sendCurrency,
    receiveCurrency,
    range,
  })

  const bitbankerGateActive =
    isSendVerificationGateEnabled() &&
    Boolean(eligibility) &&
    eligibility?.status !== "unconfigured" &&
    !eligibility?.isVerifiedForSbp

  const processingFeeAmount =
    bitbankerLiveFees && bitbankerPreview
      ? roundMoney(bitbankerPreview.feeAmount + bitbankerPreview.paymentProcessingFee)
      : quote?.feeAmount ?? 0

  const displayQuote = quote
    ? {
        ...quote,
        receiveAmount: bitbankerPreview?.receiveAmount ?? quote.receiveAmount,
        feeAmount: processingFeeAmount,
        totalAmount: bitbankerPreview?.totalAmount ?? quote.totalAmount,
        rate: bitbankerPreview?.exchangeRate ?? quote.rate,
      }
    : null

  // The same limit rule the server applies, shown under the amount before the last tap.
  const limitIssue = checkAmount(limitState?.current, sendCurrency, Number(sendAmount))
  const limitText = limitIssue ? limitMessage(limitIssue, t, i18n.language) : null

  const canAmount = Boolean(
    displayQuote && hasAmount && !limitIssue && (!bitbankerLiveFees || feesConfirmed),
  )

  useEffect(() => {
    if (!sendCurrency) return
    const switched = sendCurrency !== prevSendCurrencyRef.current
    prevSendCurrencyRef.current = sendCurrency
    setSendAmount((typed) => {
      if (!switched && typed && typed !== filledAmountRef.current) return typed
      filledAmountRef.current = startAmount
      return startAmount
    })
  }, [sendCurrency, startAmount])

  const sendCorridorReady = Boolean(sendCurrency && receiveCurrency && !fxLoading)

  const canRecipient = Boolean(recipientId)

  // Verification is a step of the flow, not an error: go straight to it and come back to Send afterwards.
  const requireVerification = () => {
    router.push("/verification?returnTo=send" as never)
  }

  const createBitbankerTransfer = async (acknowledgeLastChance = false) => {
    if (!recipientId || !displayQuote) throw new Error("Missing recipient or quote")
    const quoteRes = await fetchWithAuth("/api/send/quotes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sendAmount: Number(sendAmount),
        sendCurrency,
        receiveAmount: displayQuote.receiveAmount,
        receiveCurrency,
        recipientId,
        fulfillmentType: "bank_transfer",
      }),
    })
    const quoteBody = await quoteRes.json().catch(() => ({}))
    if (!quoteRes.ok) {
      const err = quoteBody as { error?: string; errorCode?: string }
      const key = i18nKeyForSendQuoteErrorCode(err.errorCode)
      const limitText = limitMessage(quoteBody as { errorCode?: string; details?: Record<string, number | string> }, t, i18n.language)
      if (limitText) throw new Error(limitText)
      throw new Error(key ? t(key, { defaultValue: err.error }) : err.error || "Failed to create quote")
    }
    const quoteId = (quoteBody as { quote?: { id: string } }).quote?.id
    if (!quoteId) throw new Error("Invalid quote response")

    const transferRes = await fetchWithAuth("/api/send/transfers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        quoteId,
        idempotencyKey: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}`,
        ...(acknowledgeLastChance ? { acknowledgeLastChance: true } : {}),
      }),
    })
    const transferBody = await transferRes.json().catch(() => ({}))
    if (!transferRes.ok) {
      const limitText = limitMessage(transferBody as { errorCode?: string; details?: Record<string, number | string> }, t, i18n.language)
      if (limitText) throw new Error(limitText)
      if ((transferBody as { errorCode?: string }).errorCode === "sbp_last_chance") throw new LastChanceError()
      const codeKey = i18nKeyForSendQuoteErrorCode((transferBody as { errorCode?: string }).errorCode)
      if (codeKey) throw new Error(t(codeKey, { defaultValue: (transferBody as { error?: string }).error }))
      throw new Error((transferBody as { error?: string }).error || "Failed to create SBP invoice")
    }
    const tx = (transferBody as { transaction?: CombinedTransaction }).transaction
    const payment = (transferBody as { payment?: BitbankerPayment }).payment
    if (!tx?.transaction_id || !payment) throw new Error("Invalid transfer response")
    seedTransactionCache([tx])
    setBitbankerPayment(payment)
    return tx.transaction_id
  }

  const submit = async () => {
    if (maintenance) return
    if (!recipientId || !displayQuote) return
    if (bitbankerGateActive) {
      requireVerification()
      return
    }
    setBusy(true)
    try {
      if (usesBitbanker) {
        await startSbp(false)
        return
      }
      const res = await fetchWithAuth("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sendAmount: Number(sendAmount),
          sendCurrency,
          receiveCurrency,
          receiveAmount: displayQuote.receiveAmount,
          recipientId,
          fulfillmentType: "bank_transfer",
        }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        if ((body as { errorCode?: string }).errorCode === "RATE_CHANGED") {
          void reloadFx()
          showError(t("send.rateChanged", { defaultValue: "The exchange rate changed. Check the new amount and try again." }))
          return
        }
        showError((body as { error?: string }).error || t("send.failedCreateTxn"))
        return
      }
      const id = (body as { transaction?: { transaction_id: string } }).transaction?.transaction_id
      if (id) router.replace(`/orders/${id.toLowerCase()}` as never)
    } catch (e) {
      if (e instanceof LastChanceError) {
        setLastChanceOpen(true)
        return
      }
      showError(e instanceof Error ? e.message : t("send.failedCreateTxn"))
    } finally {
      setBusy(false)
    }
  }

  /** Creates the SBP request (or hands back the one already open for this send) and opens the pay sheet over Review. */
  const startSbp = async (acknowledge: boolean) => {
    const id = await createBitbankerTransfer(acknowledge)
    setSbpPay({ id, amount: displayQuote?.totalAmount ?? 0 })
  }

  const confirmLastChance = async () => {
    setLastChanceOpen(false)
    setBusy(true)
    try {
      await startSbp(true)
    } catch (e) {
      showError(e instanceof Error ? e.message : t("send.failedCreateTxn"))
    } finally {
      setBusy(false)
    }
  }

  const goToOrder = (id: string) => {
    setSbpPay(null)
    router.replace(`/orders/${id.toLowerCase()}` as never)
  }

  const payOverlays = (
    <>
      {sbpPay ? (
        <SbpPaySheet
          open
          transactionId={sbpPay.id}
          totalRub={sbpPay.amount}
          initial={bitbankerPayment}
          onClose={() => goToOrder(sbpPay.id)}
        />
      ) : null}
      <Sheet
        open={lastChanceOpen}
        onClose={() => setLastChanceOpen(false)}
        title={t("send.lastChanceTitle", { defaultValue: "Pay this one now" })}
        footer={
          <View style={{ gap: 8 }}>
            <Button size="lg" label={t("send.lastChancePay", { defaultValue: "I'll pay now" })} onPress={() => void confirmLastChance()} />
            <Button size="lg" variant="ghost" label={t("send.lastChanceNo", { defaultValue: "Not now" })} onPress={() => setLastChanceOpen(false)} />
          </View>
        }
      >
        <Text style={{ fontSize: typeSize.body, lineHeight: 22, color: colors.muted }}>{t("send.quoteSbpLastChance")}</Text>
      </Sheet>
    </>
  )

  const goRecipient = () => {
    if (bitbankerGateActive) {
      requireVerification()
      return
    }
    setStep("recipient")
  }

  // Phone: two screens from the design system. 1 Amount, breakdown and Recipient (a sheet) on one screen; 2 Review and pay.
  if (!desktop) {
    const onPay = step === "pay" && Boolean(displayQuote)
    const goBack = () => {
      if (onPay) setStep("amount")
      else if (router.canGoBack()) router.back()
      else router.replace("/(app)/hub" as never)
    }
    const payLabel = displayQuote
      ? usesBitbanker
        ? t("marketplace.paymentHeading", { defaultValue: "Complete payment" })
        : t("send.payAmount", { amount: formatMoneyText(displayQuote.totalAmount, sendCurrency), defaultValue: "Pay {{amount}}" })
      : ""
    const needsRecipient = !bitbankerGateActive && canAmount && !recipientId
    return (
      <Screen edges={["left", "right"]} keyboard>
        <NavBar title={onPay ? t("send.reviewTitle", { defaultValue: "Review" }) : labels.title} onBack={goBack} backLabel={t("send.back", { defaultValue: "Back" })} />
        <View style={styles.mBody}>
        <ScrollView style={styles.mScrollView} contentContainerStyle={styles.mScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {maintenance ? (
            <Text style={styles.verifyBannerTitle}>{t("send.maintenance", { defaultValue: "Sending is paused for maintenance. Try again shortly." })}</Text>
          ) : null}
          {bitbankerGateActive ? (
            <Pressable style={styles.verifyBanner} onPress={() => router.push("/verification?returnTo=send" as never)}>
              <Icon name="shieldAlert" size={17} color={colors.primary} strokeWidth={2.2} />
              <Text style={styles.verifyBannerTitle}>{t("send.mobile.verifyBannerTitle", { defaultValue: "Verify identity to send money" })}</Text>
              <Text style={styles.verifyBannerAction}>{t("send.mobile.verifyBannerAction", { defaultValue: "Begin" })}</Text>
            </Pressable>
          ) : null}
          {onPay && displayQuote ? (
            <SendReviewDesign
              sendCurrency={sendCurrency}
              receiveCurrency={receiveCurrency}
              quote={displayQuote}
              recipient={selected}
              usesBitbanker={usesBitbanker}
              qrData={bitbankerPayment?.qrData}
              onChangeRecipient={() => setPanelOpen(true)}
            />
          ) : !sendCorridorReady ? (
            <View style={styles.mSkeleton}>
              <Skeleton height={44} width="70%" />
              <Skeleton height={44} width="70%" />
              <Skeleton height={140} rounded={radius.card} />
              <Skeleton height={72} rounded={radius.card} />
            </View>
          ) : (
            <SendAmountStep
              design
              sendAmount={sendAmount}
              quoteSendAmount={quoteSendAmount}
              onChangeAmount={setSendAmount}
              sendCurrency={sendCurrency}
              receiveCurrency={receiveCurrency}
              onChangeSendCurrency={handleSendCurrencyChange}
              onChangeReceiveCurrency={handleReceiveCurrencyChange}
              currencies={currencies}
              rates={rates}
              usesBitbanker={bitbankerLiveFees}
              bitbankerPreview={bitbankerLiveFees ? bitbankerPreview : null}
              quoteNotice={bitbankerLiveFees ? quoteNotice : null}
              quotePreviewLoading={bitbankerLiveFees ? quotePreviewLoading : false}
              bitbankerFeesConfirmed={bitbankerLiveFees ? feesConfirmed : true}
              ratesLoading={fxLoading}
              range={range}
              limitText={limitText}
              limitShort={limitIssue ? limitShortMessage(limitIssue, t) : null}
              onRetryQuote={retryQuote}
              onSeeLimits={() => router.push("/limits" as never)}
              recipient={selected}
              onOpenRecipient={() => setPanelOpen(true)}
            />
          )}
        </ScrollView>
        <StickyActionBar
          hint={
            onPay
              ? t("send.payTermsNote", { defaultValue: "By paying you accept the transfer terms." })
              : needsRecipient || (!recipientId && !bitbankerGateActive)
                ? t("send.chooseRecipientHint", { defaultValue: "Choose a recipient to continue." })
                : undefined
          }
        >
          {onPay ? (
            <Button size="lg" label={payLabel} onPress={() => void submit()} busy={busy} disabled={maintenance} />
          ) : (
            <Button
              size="lg"
              label={bitbankerGateActive ? t("send.mobile.verifyCta", { defaultValue: "Verify identity" }) : t("send.continue")}
              onPress={() => (bitbankerGateActive ? requireVerification() : setStep("pay"))}
              disabled={bitbankerGateActive ? false : !canAmount || !recipientId}
            />
          )}
        </StickyActionBar>
        </View>
        <RecipientSheet
          open={panelOpen}
          onClose={() => setPanelOpen(false)}
          recipients={recipients}
          recipientId={recipientId}
          receiveCurrency={receiveCurrency}
          currencies={currencies}
          onSelect={setRecipientId}
          onCreated={(rec) => mutateRecipients((prev) => [rec, ...(prev || [])])}
        />
        {payOverlays}
      </Screen>
    )
  }

  return (
    <HubLinePageShell
      title={labels.title}
      subtitle={labels.subtitle ?? t("send.sendMoneyHeroSubtitle")}
      backAriaLabel={backAria}
      keyboard
    >
      <FrameIf
        desktop={desktop}
        aside={
          <SendQuoteAside
            sendAmount={sendAmount}
            sendCurrency={sendCurrency}
            receiveCurrency={receiveCurrency}
            quote={displayQuote}
            processingFeeAmount={processingFeeAmount}
            feePending={bitbankerLiveFees && !feesConfirmed}
            hidden={Boolean(limitIssue)}
            notice={bitbankerLiveFees && !quotePreviewLoading ? quoteNotice : null}
            onRetryQuote={retryQuote}
            limit={limitState?.current && limitState.current.currency === sendCurrency ? limitState.current : null}
            onSeeLimits={() => router.push("/limits" as never)}
            locale={i18n.language}
          />
        }
      >
      {maintenance ? (
        <Text style={styles.verifyBannerTitle}>
          {t("send.maintenance", { defaultValue: "Sending is paused for maintenance. Try again shortly." })}
        </Text>
      ) : null}
      {bitbankerGateActive ? (
        <Pressable style={styles.verifyBanner} onPress={() => router.push("/verification?returnTo=send" as never)}>
          <Icon name="shieldAlert" size={17} color={colors.primary} strokeWidth={2.2} />
          <Text style={styles.verifyBannerTitle}>
            {t("send.mobile.verifyBannerTitle", { defaultValue: "Verify identity to send money" })}
          </Text>
          <Text style={styles.verifyBannerAction}>{t("send.mobile.verifyBannerAction", { defaultValue: "Begin" })}</Text>
        </Pressable>
      ) : null}

      {desktop ? <SendStepper step={step} /> : <SendStepProgress step={step} />}

      {step === "amount" ? (
        !sendCorridorReady ? (
          <View style={styles.sendLoading} accessibilityLabel={t("send.loadingCorridor", { defaultValue: "Loading" })}>
            <Skeleton height={120} rounded={radius.card} />
            <Skeleton height={120} rounded={radius.card} />
            <Skeleton width={200} height={36} rounded={999} />
          </View>
        ) : (
        <>
          <SendAmountStep
            design
            sendAmount={sendAmount}
            quoteSendAmount={quoteSendAmount}
            onChangeAmount={setSendAmount}
            sendCurrency={sendCurrency}
            receiveCurrency={receiveCurrency}
            onChangeSendCurrency={handleSendCurrencyChange}
            onChangeReceiveCurrency={handleReceiveCurrencyChange}
            currencies={currencies}
            rates={rates}
            usesBitbanker={bitbankerLiveFees}
            bitbankerPreview={bitbankerLiveFees ? bitbankerPreview : null}
            quoteNotice={bitbankerLiveFees ? quoteNotice : null}
            quotePreviewLoading={bitbankerLiveFees ? quotePreviewLoading : false}
            bitbankerFeesConfirmed={bitbankerLiveFees ? feesConfirmed : true}
            ratesLoading={fxLoading}
            range={range}
            hideQuote={desktop}
            limitText={limitText}
            limitShort={limitIssue ? limitShortMessage(limitIssue, t) : null}
            onRetryQuote={retryQuote}
            onSeeLimits={() => router.push("/limits" as never)}
            recipient={selected}
            onOpenRecipient={() => setPanelOpen(true)}
          />
          <View style={styles.footer}>
            <PrimaryButton label={bitbankerGateActive ? t("send.mobile.verifyCta", { defaultValue: "Verify identity" }) : t("send.continue")} onPress={goRecipient} disabled={!canAmount} />
          </View>
        </>
        )
      ) : null}

      {step === "recipient" ? (
        <>
          {desktop ? (
            <View style={styles.recipientPick}>
              <Text style={styles.recipientPickTitle}>{t("send.mobile.recipientHeadline", { defaultValue: "Who receives it?" })}</Text>
              <View style={styles.recipientPickCard}>
                <View style={styles.recipientPickBody}>
                  <Text style={styles.recipientPickLabel}>{t("send.recipientLabel", { defaultValue: "Recipient" })}</Text>
                  <Text style={styles.recipientPickName}>{selected ? selected.full_name : t("send.aside.noRecipient", { defaultValue: "No recipient chosen yet." })}</Text>
                  {selected ? <Text style={styles.recipientPickMeta}>{[selected.bank_name, maskAccount(selected.account_number)].filter(Boolean).join(" · ")}</Text> : null}
                </View>
                <PrimaryButton label={selected ? t("send.change", { defaultValue: "Change" }) : t("send.aside.choose", { defaultValue: "Choose recipient" })} variant="secondary" onPress={() => setPanelOpen(true)} />
              </View>
            </View>
          ) : null}
          {desktop ? (
            <Sheet
              open={panelOpen}
              size="tall"
              title={t("send.aside.choose", { defaultValue: "Choose recipient" })}
              onClose={() => setPanelOpen(false)}
              footer={<PrimaryButton label={selected ? t("send.aside.use", { name: selected.full_name, defaultValue: "Use {{name}}" }) : t("send.aside.choose", { defaultValue: "Choose recipient" })} disabled={!recipientId} onPress={() => setPanelOpen(false)} />}
            >
              <SendRecipientStep
                receiveCurrency={receiveCurrency}
                currencies={currencies}
                recipients={recipients}
                recipientId={recipientId}
                onSelectRecipient={setRecipientId}
                onRecipientCreated={(rec) => mutateRecipients((prev) => [rec, ...(prev || [])])}
              />
            </Sheet>
          ) : (
          <SendRecipientStep
            receiveCurrency={receiveCurrency}
            currencies={currencies}
            recipients={recipients}
            recipientId={recipientId}
            onSelectRecipient={setRecipientId}
            onRecipientCreated={(rec) => mutateRecipients((prev) => [rec, ...(prev || [])])}
          />
          )}
          <View style={styles.footer}>
            <PrimaryButton label={t("send.continue")} onPress={() => setStep("pay")} disabled={!canRecipient} />
            <PrimaryButton label={t("send.back")} variant="ghost" onPress={() => setStep("amount")} />
          </View>
        </>
      ) : null}

      {step === "pay" && displayQuote ? (
        <>
          <SendReviewDesign
            sendCurrency={sendCurrency}
            receiveCurrency={receiveCurrency}
            quote={displayQuote}
            recipient={selected}
            usesBitbanker={usesBitbanker}
            qrData={bitbankerPayment?.qrData}
          />
          <View style={styles.footer}>
            <PrimaryButton
              label={
                usesBitbanker
                  ? t("marketplace.paymentHeading", { defaultValue: "Complete payment" })
                  : t("send.payAmount", { amount: formatMoneyText(displayQuote.totalAmount, sendCurrency), defaultValue: "Pay {{amount}}" })
              }
              onPress={() => void submit()}
              busy={busy}
            />
            <PrimaryButton label={t("send.back")} variant="ghost" onPress={() => setStep("recipient")} />
          </View>
        </>
      ) : null}
      </FrameIf>
      {payOverlays}
    </HubLinePageShell>
  )
}

class LastChanceError extends Error {
  constructor() {
    super("sbp_last_chance")
  }
}

function FrameIf({ desktop, aside, children }: { desktop: boolean; aside: React.ReactNode; children: React.ReactNode }) {
  return desktop ? <SendDesktopFrame aside={aside}>{children}</SendDesktopFrame> : <>{children}</>
}

const styles = StyleSheet.create({
  mBody: { flex: 1, minHeight: 0 },
  mScrollView: { flex: 1, minHeight: 0 },
  mScroll: { paddingHorizontal: space.gutter, paddingTop: space.md, paddingBottom: 120, gap: space.lg },
  mSkeleton: { gap: 16 },
  sendLoading: { padding: space.gutter, gap: space.md },
  recipientPick: { gap: 12 },
  recipientPickTitle: { fontSize: typeSize.title, fontWeight: "700", color: colors.text, letterSpacing: -0.3 },
  recipientPickCard: { gap: 16, padding: 16, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  recipientPickBody: { gap: 2 },
  recipientPickLabel: { fontSize: typeSize.caption, fontWeight: "600", color: colors.muted },
  recipientPickName: { fontSize: typeSize.headline, fontWeight: "700", color: colors.text },
  recipientPickMeta: { fontSize: typeSize.meta, color: colors.muted },
  verifyBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
    borderRadius: radius.row,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.heroBody,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minHeight: 40,
  },
  verifyBannerTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: typeSize.caption,
    lineHeight: 16,
    fontWeight: "600",
    color: colors.text,
  },
  verifyBannerAction: { fontSize: typeSize.caption, fontWeight: "700", color: colors.primary },
  footer: { marginTop: 20, gap: 10 },
})
