import { useRouter } from "expo-router"
import { StyleSheet, View } from "react-native"
import { useTranslation } from "react-i18next"
import { BrandLogo } from "@/components/brand-logo"
import { FlagIcon } from "@/components/flag-icon"
import { LanguagePicker } from "@/components/language-picker"
import { PrimaryButton } from "@/components/primary-button"
import { ScreenScroll } from "@/components/screen"
import { AppText } from "@/components/ui/app-text"
import { ListGroup, ListRow } from "@/components/ui/list-row"
import { markWelcomeSeen } from "@/lib/welcome"
import { space } from "@/lib/theme"

/**
 * First screen for a signed-out person: what Ciuna is, and the two decisions that shape everything after it, where
 * they are and which language to use. Russia is the only live region today, so it is shown as the confirmed region;
 * the row becomes a picker when a second region pack ships.
 */
export default function WelcomeScreen() {
  const { t } = useTranslation("app")
  const router = useRouter()

  const onContinue = async () => {
    await markWelcomeSeen()
    router.push("/auth/login")
  }

  return (
    <ScreenScroll contentStyle={styles.content}>
      <View style={styles.top}>
        <BrandLogo height={32} />
        <AppText variant="largeTitle" accessibilityRole="header" style={styles.headline}>
          {t("auth.welcome.title", { defaultValue: "Everything for life abroad" })}
        </AppText>
        <AppText variant="body" tone="muted">
          {t("auth.welcome.body", { defaultValue: "Order food, shop, send money home and book experts. One account." })}
        </AppText>
      </View>
      <View style={styles.bottom}>
        <ListGroup title={t("auth.welcome.whereYouAre", { defaultValue: "Where you are" })}>
          <ListRow
            leading={<FlagIcon code="RU" size={28} />}
            title={t("auth.welcome.regionRu", { defaultValue: "Russia" })}
            subtitle={t("auth.welcome.regionRuMeta", { defaultValue: "Rouble · cards and SBP" })}
          />
          <LanguagePicker asListRow />
        </ListGroup>
        <PrimaryButton label={t("auth.welcome.continue", { defaultValue: "Continue" })} onPress={() => void onContinue()} />
      </View>
    </ScreenScroll>
  )
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: "space-between", paddingTop: space.xl, gap: space.xl },
  top: { gap: space.md },
  headline: { marginTop: space.xl },
  bottom: { width: "100%", maxWidth: 448, alignSelf: "center" },
})
