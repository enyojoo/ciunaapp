import { StyleSheet, View } from "react-native"
import { useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { Avatar } from "@/components/avatar"
import { Button } from "@/components/ui/button"
import { DesignIcon } from "@/components/ui/icon"
import { ListGroup, ListRow } from "@/components/ui/list-row"
import { StickyActionBar } from "@/components/ui/sticky-action-bar"
import { useChatUnread } from "@/lib/order-chat"
import { colors } from "@/lib/theme"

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

/** The order page's one action while an order is live. The dot on the chat icon means the seller has written. */
export function StickyMessageSeller({ orderId }: { orderId: string }) {
  const { t } = useTranslation("app")
  const router = useRouter()
  const { unread, unavailable } = useChatUnread(orderId)
  if (unavailable) return null
  return (
    <StickyActionBar>
      <Button
        size="lg"
        leading={
          <View>
            <DesignIcon name="chat" size={20} color={colors.onPrimary} />
            {unread > 0 ? <View style={[styles.dot, styles.dotOnPrimary]} /> : null}
          </View>
        }
        label={t("chat.messageSeller", { defaultValue: "Message seller" })}
        accessibilityHint={unread > 0 ? t("chat.unreadAria", { defaultValue: "New messages" }) : undefined}
        onPress={() => router.push(`/orders/${orderId}/chat` as never)}
      />
    </StickyActionBar>
  )
}

const styles = StyleSheet.create({
  dot: {
    position: "absolute",
    top: -3,
    right: -4,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  dotOnPrimary: { backgroundColor: colors.onPrimary, borderColor: colors.primary },
})
