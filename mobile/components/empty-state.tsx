import type { ReactNode } from "react"
import { StyleSheet, Text, View } from "react-native"
import { PrimaryButton } from "./primary-button"
import { DesignIcon } from "@/components/ui/icon"
import { Illustration, type IllustrationName } from "@/components/ui/illustration"
import type { DesignIconName } from "@/components/ui/design-icon-paths"
import { colors, type as typeSize } from "@/lib/theme"

export function EmptyState({
  title,
  body,
  actionLabel,
  onAction,
  icon,
  glyph,
  art: artwork,
}: {
  title: string
  body?: string
  actionLabel?: string
  onAction?: () => void
  /** Design: a tinted icon well above the title (one Lucide icon, 26px). */
  icon?: ReactNode
  /** Shorthand for `icon`: a design icon in the well. */
  glyph?: DesignIconName
  /** Large empty screens show an illustration above the title; small lists keep the glyph well. */
  art?: IllustrationName
}) {
  const art = icon ?? (glyph ? <DesignIcon name={glyph} size={28} color={colors.primaryText} /> : null)
  return (
    <View style={styles.wrap}>
      {artwork ? (
        <View style={styles.artwork}>
          <Illustration name={artwork} />
        </View>
      ) : art ? (
        <View style={styles.iconWell}>{art}</View>
      ) : null}
      <Text style={styles.title}>{title}</Text>
      {body ? <Text style={styles.body}>{body}</Text> : null}
      {actionLabel && onAction ? (
        <View style={styles.action}>
          <PrimaryButton label={actionLabel} onPress={onAction} />
        </View>
      ) : null}
    </View>
  )
}

export function ComingSoon({ title }: { title: string }) {
  return <EmptyState title={title} body="This line is on the grid but not an engine yet." />
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", paddingHorizontal: 24, paddingVertical: 64 },
  artwork: { marginBottom: 16 },
  iconWell: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.fill, alignItems: "center", justifyContent: "center", marginBottom: 16 },
  title: { textAlign: "center", fontSize: typeSize.headline, lineHeight: 26, fontWeight: "700", color: colors.text },
  body: { marginTop: 8, textAlign: "center", fontSize: typeSize.body, lineHeight: 22, color: colors.muted, maxWidth: 300 },
  action: { marginTop: 24, width: "100%", maxWidth: 280 },
})
