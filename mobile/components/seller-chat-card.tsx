import { Pressable, StyleSheet, Text, View } from "react-native"
import { useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { Avatar } from "@/components/avatar"
import { PrimaryButton } from "@/components/primary-button"
import { DesignIcon } from "@/components/ui/icon"
import { ListGroup, ListRow } from "@/components/ui/list-row"
import { useChatUnread } from "@/lib/order-chat"
import { colors, radius, type as typeSize } from "@/lib/theme"

/** The vendor row (MobileActivity order detail): photo, name, a line under it, a chat icon. A dot shows new messages. */
export function SellerChatCard({ orderId, sellerName, photoUrl, meta }: { orderId: string; sellerName?: string | null; photoUrl?: string | null; meta?: string | null }) {
  const { t } = useTranslation("app")
  const router = useRouter()
  const { unread, unavailable } = useChatUnread(orderId)
  if (unavailable) return null
  const label = t("chat.messageSeller", { defaultValue: "Message seller" })
  return (
    <ListGroup>
      <ListRow
        title={sellerName || label}
        subtitle={unread > 0 ? t("chat.unreadAria", { defaultValue: "New messages" }) : meta || t("chat.messageSellerHint", { defaultValue: "Ask about your order" })}
        leading={<Avatar name={sellerName || "?"} size={40} uri={photoUrl} />}
        trailing={
          <View>
            <DesignIcon name="chat" size={20} color={colors.text} />
            {unread > 0 ? <View style={styles.dot} /> : null}
          </View>
        }
        chevron={false}
        onPress={() => router.push(`/orders/${orderId}/chat` as never)}
        accessibilityLabel={unread > 0 ? `${label}. ${t("chat.unreadAria", { defaultValue: "New messages" })}` : label}
      />
    </ListGroup>
  )
}

/** Bottom bar with the same Message seller action, shown while an order is live. */
export function StickyMessageSeller({ orderId }: { orderId: string }) {
  const { t } = useTranslation("app")
  const router = useRouter()
  const { unread, unavailable } = useChatUnread(orderId)
  if (unavailable) return null
  return (
    <View style={styles.sticky}>
      <View style={styles.stickyInner}>
        <PrimaryButton
          label={(unread > 0 ? "● " : "") + t("chat.messageSeller", { defaultValue: "Message seller" })}
          onPress={() => router.push(`/orders/${orderId}/chat` as never)}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  sticky: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 14, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  stickyInner: { width: "100%", maxWidth: 672, alignSelf: "center" },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 64,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 14,
  },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.primaryTint },
  photo: { width: 40, height: 40, borderRadius: 20 },
  dot: {
    position: "absolute",
    top: 2,
    right: 2,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  body: { flex: 1, minWidth: 0 },
  title: { fontSize: typeSize.body, fontWeight: "700", color: colors.text },
  hint: { marginTop: 2, fontSize: typeSize.meta, color: colors.muted },
})
