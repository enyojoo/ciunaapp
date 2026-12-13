import { useRef } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import * as DocumentPicker from "expo-document-picker"
import { Check, CreditCard, Landmark, Upload, X } from "lucide-react-native"
import { useTranslation } from "react-i18next"
import type { MarketplaceMethod } from "@ciuna/shared"
import { YooKassaCheckoutWidget } from "@/components/yookassa-checkout-widget"
import { OnlinePaySkeleton } from "@/components/online-pay-skeleton"
import { PrimaryButton } from "@/components/primary-button"
import { Button } from "@/components/ui/button"
import { DesignIcon } from "@/components/ui/icon"
import { PaymentMethodRow } from "@/components/ui/payment-method-row"
import { colors, radius, space, type as typeSize, ui } from "@/lib/theme"
import type { MarketplacePayTab } from "./marketplace-pay-types"

export type { MarketplacePayTab }

type ReceiptAsset = {
  uri: string
  name: string
  mimeType?: string | null
  size?: number | null
}

type Props = {
  methods: MarketplaceMethod[]
  payTab: MarketplacePayTab
  onPayTab: (tab: MarketplacePayTab) => void
  methodId: string
  onMethodId: (id: string) => void
  amount: number
  currency: string
  amountLabel: string
  reference?: string | null
  onlinePayment?: { transactionId: string; confirmationToken: string | null } | null
  proofSubmitted?: boolean
  receiptFile: ReceiptAsset | null
  onReceiptFile: (file: ReceiptAsset | null) => void
  busy: boolean
  canAct: boolean
  onPay: () => void
  onIvePaid: () => void
  onWidgetCompleted: () => void
  onWidgetFailed: () => void
  hideOnlineCta?: boolean
  onNativePay?: () => void
  showNativePay?: boolean
  /** True while creating the YooKassa attempt so the frame shows a spinner, not “tap Pay”. */
  onlineCreating?: boolean
}

function InstructionRows({
  instructions,
  reference,
}: {
  instructions: Record<string, unknown>
  reference?: string | null
}) {
  const { t } = useTranslation("app")
  const entries = Object.entries(instructions).filter(
    ([k, v]) => !["type", "name"].includes(k) && v != null && String(v).trim() !== "",
  )
  return (
    <View style={styles.instructionCard}>
      {entries.map(([k, v]) => (
        <View key={k} style={styles.instructionRow}>
          <Text style={styles.instructionLabel}>
            {t(`marketplace.instructionsLabels.${k}`, {
              defaultValue: k.replaceAll("_", " "),
            })}
          </Text>
          <Text selectable style={styles.instructionValue}>
            {String(v)}
          </Text>
        </View>
      ))}
      {!!reference && (
        <View style={[styles.instructionRow, styles.instructionRef]}>
          <Text style={styles.instructionLabel}>
            {t("marketplace.reference", { defaultValue: "Payment reference" })}
          </Text>
          <Text selectable style={styles.instructionMono}>
            {reference}
          </Text>
        </View>
      )}
    </View>
  )
}

export function MarketplacePayStep({
  methods,
  payTab,
  onPayTab,
  methodId,
  onMethodId,
  amountLabel,
  reference,
  onlinePayment,
  proofSubmitted,
  receiptFile,
  onReceiptFile,
  busy,
  canAct,
  onPay,
  onIvePaid,
  onWidgetCompleted,
  onWidgetFailed,
  hideOnlineCta,
  onNativePay,
  showNativePay,
  onlineCreating,
}: Props) {
  const { t } = useTranslation("app")
  const m = (key: string, fallback: string) => t(`marketplace.${key}`, { defaultValue: fallback })
  const hasOnline = methods.some((x) => x.rail === "yookassa")
  const manuals = methods.filter((x) => x.rail === "manual")
  // Marketplace orders (Food, Mart, Experts) are paid online only. Manual bank transfer is not offered here.
  const selectedManual = manuals.find((x) => x.id === methodId) || manuals[0]
  const picking = useRef(false)
  const showOnline = hasOnline

  async function pickReceipt() {
    if (picking.current || busy) return
    picking.current = true
    try {
      const selected = await DocumentPicker.getDocumentAsync({
        type: ["image/jpeg", "image/png", "application/pdf"],
        copyToCacheDirectory: true,
      })
      if (selected.canceled) return
      const file = selected.assets[0]
      if ((file.size || 0) > 10 * 1024 * 1024) return
      onReceiptFile({
        uri: file.uri,
        name: file.name,
        mimeType: file.mimeType,
        size: file.size,
      })
    } finally {
      picking.current = false
    }
  }

  return (
    <View style={styles.wrap}>
      {!hasOnline ? (
        <View style={styles.panel}>
          <Text style={styles.secureNote}>{m("onlineUnavailable", "Online payment is not available right now. Please try again in a little while.")}</Text>
        </View>
      ) : null}

      {showOnline ? (
        <View style={[styles.panel, styles.onlinePanel]}>
          {onlinePayment?.confirmationToken ? (
            <YooKassaCheckoutWidget
              transactionId={onlinePayment.transactionId}
              confirmationToken={onlinePayment.confirmationToken}
              onCompleted={onWidgetCompleted}
              onFailed={onWidgetFailed}
            />
          ) : showNativePay && onNativePay ? (
            <View style={styles.nativeOnline}>
              <Button size="lg" label={`${m("pay", "Pay")} ${amountLabel}`} busy={busy} disabled={!canAct} onPress={onNativePay} />
              <Text style={styles.secureNote}>{m("payNativeNote", "A secure sheet opens with your card, SBP and SberPay. Card details go straight to the payment provider.")}</Text>
            </View>
          ) : (
            <OnlinePaySkeleton
              hint={canAct || onlineCreating || busy || hideOnlineCta ? undefined : m("completeDetails", "Complete the details above to continue.")}
            />
          )}
        </View>
      ) : null}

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
  /** Less inset so YooKassa (≥288px) can fit on narrow phones. */
  onlinePanel: {
    gap: 0,
    padding: 8,
    overflow: "hidden",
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
