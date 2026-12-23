import { useEffect } from "react"
import { Platform, Pressable, StyleSheet, View } from "react-native"
import { useTranslation } from "react-i18next"
import { OrderDetail } from "@/components/order-detail"
import { DesignIcon } from "@/components/ui/icon"
import { IconButton } from "@/components/ui/icon-button"
import { colors, shadow } from "@/lib/theme"

/** Desktop Activity: the order or transfer opens in a sheet from the right, over the table. */
export function ActivityDetailSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useTranslation("app")

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  const close = t("common.close", { defaultValue: "Close" })
  return (
    <View style={styles.overlay}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityRole="button" accessibilityLabel={close} />
      <View style={styles.sheet}>
        <View style={styles.head}>
          <IconButton label={close} onPress={onClose} size={36}>
            <DesignIcon name="x" size={18} color={colors.text} />
          </IconButton>
        </View>
        <OrderDetail key={id} id={id} embedded />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  overlay: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, flexDirection: "row", justifyContent: "flex-end" },
  scrim: { flex: 1, backgroundColor: "rgba(15, 23, 42, 0.25)" },
  sheet: { width: 460, maxWidth: "90%", backgroundColor: colors.paper, borderLeftWidth: 1, borderLeftColor: colors.border, ...shadow({ opacity: 0.16, radius: 24, offsetY: 0, elevation: 12 }) },
  head: { flexDirection: "row", justifyContent: "flex-end", paddingHorizontal: 16, paddingTop: 12 },
})
