import { useRouter } from "expo-router"
import { useState } from "react"
import { ScrollView, StyleSheet, View } from "react-native"
import { useTranslation } from "react-i18next"
import { BrandLogo } from "@/components/brand-logo"
import { FlagIcon } from "@/components/flag-icon"
import { LanguagePicker } from "@/components/language-picker"
import { PrimaryButton } from "@/components/primary-button"
import { Screen } from "@/components/screen"
import { SheetPicker } from "@/components/sheet-picker"
import { StickyActionBar } from "@/components/ui/sticky-action-bar"
import { AppText } from "@/components/ui/app-text"
import { ListGroup, ListRow } from "@/components/ui/list-row"
import { markWelcomeSeen } from "@/lib/welcome"
import { space, textStyles } from "@/lib/theme"

/**
 * First screen for a signed-out person: what Ciuna is, and the two decisions that shape everything after it, where
 * they are and which language to use. Russia is the only live region today, so it is shown as the confirmed region;
 * the row becomes a picker when a second region pack ships.
 */
export default function WelcomeScreen() {
  const { t } = useTranslation("app")
  const router = useRouter()
  const [regionOpen, setRegionOpen] = useState(false)

  const onContinue = async () => {
    await markWelcomeSeen()
    router.push("/auth/login")
  }

  return (
    <Screen>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.top}>
          <BrandLogo height={32} />
          <AppText variant="largeTitle" accessibilityRole="header" style={styles.headline}>
            {t("auth.welcome.title", { defaultValue: "Everything for life abroad" })}
          </AppText>
          <AppText variant="body" tone="muted">
            {t("auth.welcome.body", { defaultValue: "Order food, shop, send money home and book experts. One account." })}
          </AppText>
        </View>
        <ListGroup title={t("auth.welcome.whereYouAre", { defaultValue: "Where you are" })}>
          <ListRow
            leading={<FlagIcon code="RU" size={32} />}
            title={t("auth.welcome.regionRu", { defaultValue: "Russia" })}
            subtitle={t("auth.welcome.regionRuMeta", { defaultValue: "Rouble · cards and SBP" })}
            onPress={() => setRegionOpen(true)}
          />
          <LanguagePicker asListRow />
        </ListGroup>
      </ScrollView>
      <StickyActionBar>
        <PrimaryButton size="lg" label={t("auth.welcome.continue", { defaultValue: "Continue" })} onPress={() => void onContinue()} />
      </StickyActionBar>
      <SheetPicker
        open={regionOpen}
        title={t("auth.welcome.whereYouAre", { defaultValue: "Where you are" })}
        items={["RU"]}
        keyExtractor={(c) => c}
        labelExtractor={() => t("auth.welcome.regionRu", { defaultValue: "Russia" })}
        leadingExtractor={(c) => <FlagIcon code={c} size={24} />}
        selectedId="RU"
        onSelect={() => setRegionOpen(false)}
        onClose={() => setRegionOpen(false)}
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { flexGrow: 1, justifyContent: "space-between", paddingTop: space.xl, paddingHorizontal: 16, paddingBottom: space.lg, gap: space.xl },
  top: { gap: space.md },
  headline: { ...textStyles.largeTitle, fontSize: 40, lineHeight: 44, letterSpacing: -0.8, marginTop: space.xl },
})
