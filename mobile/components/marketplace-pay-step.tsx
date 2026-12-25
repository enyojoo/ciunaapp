import { StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import type { MarketplaceMethod } from "@ciuna/shared"
import { YooKassaCheckoutWidget } from "@/components/yookassa-checkout-widget"
import { OnlinePaySkeleton } from "@/components/online-pay-skeleton"
import { Button } from "@/components/ui/button"
import { colors, radius, space, type as typeSize, ui } from "@/lib/theme"

type ReceiptAsset = {
  uri: string
  name: string
  mimeType?: string | null
  size?: number | null
}

type Props = {
  methods: MarketplaceMethod[]
  amountLabel: string
  onlinePayment?: { transactionId: string; confirmationToken: string | null } | null
  busy: boolean
  canAct: boolean
  onWidgetCompleted: () => void
  onWidgetFailed: () => void
  /** Create a fresh payment attempt after a failure (Try again). */
  onRetry?: () => void
  /** Start checkout again after the first submit failed (no order yet). */
  onCreate?: () => void
  hideOnlineCta?: boolean
  onNativePay?: () => void
  showNativePay?: boolean
  /** True while creating the YooKassa attempt so the frame shows a spinner, not “tap Pay”. */
  onlineCreating?: boolean
}

/** Marketplace orders (Food, Mart, Experts) are paid online only: the provider's form on web, its secure sheet in the store builds. */
export function MarketplacePayStep({
  methods,
  amountLabel,
  onlinePayment,
  busy,
  canAct,
  onWidgetCompleted,
  onWidgetFailed,
  onRetry,
  onCreate,
  hideOnlineCta,
  onNativePay,
  showNativePay,
  onlineCreating,
}: Props) {
  const { t } = useTranslation("app")
  const m = (key: string, fallback: string) => t(`marketplace.${key}`, { defaultValue: fallback })
  const hasOnline = methods.some((x) => x.rail === "yookassa")
  // The frame is for the payment form. A single button (Pay, Try again) stands on its own.
  const bareButton = !onlinePayment?.confirmationToken && Boolean((showNativePay && onNativePay) || (onCreate && !onlineCreating))

  return (
    <View style={styles.wrap}>
      {!hasOnline ? (
        <View style={styles.panel}>
          <Text style={styles.secureNote}>{m("onlineUnavailable", "Online payment is not available right now. Please try again in a little while.")}</Text>
        </View>
      ) : (
        <View style={bareButton ? undefined : [styles.panel, styles.onlinePanel]}>
          {onlinePayment?.confirmationToken ? (
            <YooKassaCheckoutWidget
              transactionId={onlinePayment.transactionId}
              confirmationToken={onlinePayment.confirmationToken}
              onCompleted={onWidgetCompleted}
              onFailed={onWidgetFailed}
              onRetry={onRetry}
            />
          ) : showNativePay && onNativePay ? (
            <View style={styles.nativeOnline}>
              <Button size="lg" label={`${m("pay", "Pay")} ${amountLabel}`} busy={busy} disabled={!canAct} onPress={onNativePay} />
              <Text style={styles.secureNote}>{m("payNativeNote", "A secure sheet opens with your card, SBP and SberPay. Card details go straight to the payment provider.")}</Text>
            </View>
          ) : onCreate && !onlineCreating ? (
            <View style={styles.nativeOnline}>
              <Button size="lg" label={t("hub.pay.tryAgain", { defaultValue: "Try again" })} busy={busy} disabled={!canAct || busy} onPress={onCreate} />
            </View>
          ) : (
            <OnlinePaySkeleton
              hint={canAct || onlineCreating || busy || hideOnlineCta ? undefined : m("completeDetails", "Complete the details above to continue.")}
            />
          )}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  methodsGroup: { gap: 10 },
  nativeOnline: { gap: 12 },
  secureNote: { fontSize: typeSize.caption, lineHeight: 16, color: colors.muted, textAlign: "center" },
  wrap: { gap: 12, width: "100%", alignSelf: "stretch", minWidth: 0 },
  sectionTitle: {
    fontSize: typeSize.label,
    fontWeight: "700",
    color: colors.text,
    letterSpacing: -0.2,
  },
  tabRow: { flexDirection: "row", gap: 10 },
  tab: {
    flex: 1,
    minHeight: space.tap + 8,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tabActive: {
    borderColor: colors.primary,
    backgroundColor: colors.heroBody,
  },
  tabLabel: {
    fontSize: typeSize.meta,
    fontWeight: "600",
    color: colors.muted,
    textAlign: "center",
  },
  tabLabelActive: { color: colors.primary },
  panel: {
    ...ui.card,
    gap: 14,
    padding: 16,
    width: "100%",
    minWidth: 0,
    alignSelf: "stretch",
  },
  /** Less inset so YooKassa (≥288px) can fit on narrow phones. Height stays visible so the widget can grow. */
  onlinePanel: {
    gap: 8,
    padding: 8,
    overflow: "visible",
  },
  hint: { fontSize: typeSize.meta, lineHeight: 18, color: colors.muted },
  methodRow: {
    minHeight: space.tap,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: radius.row,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.paper,
  },
  methodRowActive: {
    borderColor: colors.primary,
    backgroundColor: colors.heroBody,
  },
  methodName: { flex: 1, fontSize: typeSize.label, fontWeight: "600", color: colors.text },
  methodNameActive: { color: colors.primary },
  instructionCard: {
    gap: 14,
    padding: 14,
    borderRadius: radius.row,
    backgroundColor: colors.paper,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  instructionRow: { gap: 4 },
  instructionRef: {
    marginTop: 4,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  instructionLabel: {
    fontSize: typeSize.caption,
    fontWeight: "600",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    color: colors.muted,
  },
  instructionValue: { fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  instructionMono: {
    fontSize: typeSize.label,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
    color: colors.text,
  },
  upload: {
    minHeight: space.tap + 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: radius.row,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.border,
    backgroundColor: colors.paper,
  },
  uploadDone: {
    borderStyle: "solid",
    borderColor: colors.successBorder,
    backgroundColor: colors.successSurface,
  },
  uploadIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.row,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.supportBg,
  },
  uploadIconDone: { backgroundColor: colors.successSurface },
  uploadCopy: { flex: 1, minWidth: 0 },
  uploadTitle: { fontSize: typeSize.label, fontWeight: "600", color: colors.text },
  uploadMeta: { marginTop: 2, fontSize: typeSize.meta, color: colors.muted },
  successBox: {
    borderRadius: radius.row,
    backgroundColor: colors.successSurface,
    padding: 14,
  },
  successText: { fontSize: typeSize.meta, fontWeight: "600", color: colors.success },
})
