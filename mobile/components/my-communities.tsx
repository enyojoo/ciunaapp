import { useEffect, useState } from "react"
import { StyleSheet, View } from "react-native"
import { useTranslation } from "react-i18next"
import { COMMUNITY_IDS, type CommunityId } from "@ciuna/shared"
import { pickerStyles } from "@/components/header-picker"
import { AppText, Button, Icon, IconWell, ListRow } from "@/components/ui"
import { Chip } from "@/components/ui/chip"
import { Sheet } from "@/components/ui/sheet"
import { setMyCommunities, useAvailableCommunities, useMyCommunities } from "@/lib/community"
import { colors, radius, space } from "@/lib/theme"

/** Choose the communities you shop from: any number, or none. */
function MyCommunitiesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation("app")
  const { mine } = useMyCommunities()
  const [draft, setDraft] = useState<CommunityId[]>(mine)
  useEffect(() => {
    if (open) setDraft(mine)
  }, [open, mine])
  return (
    <Sheet
      open={open}
      title={t("hub.myCommunitiesTitle", { defaultValue: "Which communities do you shop from?" })}
      onClose={onClose}
      footer={
        <Button
          label={t("hub.myCommunitiesSave", { defaultValue: "Save" })}
          onPress={() => {
            void setMyCommunities(draft)
            onClose()
          }}
        />
      }
    >
      <AppText variant="meta" tone="muted" style={pickerStyles.hint}>
        {t("hub.myCommunitiesHint", { defaultValue: "Pick as many as you like. Kept on this device only; sellers never see it." })}
      </AppText>
      <View style={styles.chips}>
        {COMMUNITY_IDS.map((id) => (
          <Chip
            key={id}
            label={t(`hub.community_${id}`, { defaultValue: id })}
            selected={draft.includes(id)}
            onPress={() => setDraft((d) => (d.includes(id) ? d.filter((c) => c !== id) : [...d, id]))}
          />
        ))}
      </View>
    </Sheet>
  )
}

/** Account row: "My communities", with the first choice and how many more. */
export function MyCommunitiesRow() {
  const { t } = useTranslation("app")
  const { mine } = useMyCommunities()
  const [open, setOpen] = useState(false)
  const value = mine[0] ? t(`hub.community_${mine[0]}`, { defaultValue: mine[0] }) + (mine.length > 1 ? ` +${mine.length - 1}` : "") : undefined
  return (
    <>
      <ListRow
        leading={
          <IconWell>
            <Icon name="users" size={18} color={colors.neutralText} />
          </IconWell>
        }
        title={t("hub.myCommunities", { defaultValue: "My communities" })}
        value={value}
        onPress={() => setOpen(true)}
      />
      <MyCommunitiesSheet open={open} onClose={() => setOpen(false)} />
    </>
  )
}

/** Asked once, on Food or Mart, when stores there name communities. Choosing or "Not now" both end it; Account keeps the choice. */
export function MyCommunitiesPrompt({ line }: { line: "food" | "mart" }) {
  const { t } = useTranslation("app")
  const { asked, ready } = useMyCommunities()
  const available = useAvailableCommunities(line)
  const [open, setOpen] = useState(false)
  if (!ready || asked || available.length === 0) return null
  return (
    <View style={styles.prompt}>
      <AppText variant="bodyStrong">{t("hub.myCommunitiesTitle", { defaultValue: "Which communities do you shop from?" })}</AppText>
      <AppText variant="meta" tone="muted">
        {t("hub.myCommunitiesBody", { defaultValue: "We'll show their stores first. You still see everyone else's." })}
      </AppText>
      <View style={styles.actions}>
        <Button size="sm" fullWidth={false} label={t("hub.myCommunitiesChoose", { defaultValue: "Choose" })} onPress={() => setOpen(true)} />
        <Button size="sm" fullWidth={false} variant="ghost" label={t("hub.myCommunitiesLater", { defaultValue: "Not now" })} onPress={() => void setMyCommunities([])} />
      </View>
      <MyCommunitiesSheet open={open} onClose={() => setOpen(false)} />
    </View>
  )
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, paddingBottom: space.sm },
  prompt: { gap: 4, padding: space.lg, marginBottom: space.lg, borderRadius: radius.card, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  actions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm, marginTop: space.sm },
})
