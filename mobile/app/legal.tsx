import { View } from "react-native"
import { useTranslation } from "react-i18next"
import { ScreenScroll } from "@/components/screen"
import { Icon } from "@/components/ui/icon"
import { IconWell, ListGroup, ListRow } from "@/components/ui/list-row"
import { useExternalLink } from "@/lib/external-link"
import { LEGAL_URLS } from "@/lib/legal-links"
import { colors } from "@/lib/theme"

/** Legal documents in one place. Each opens the published page in-app (the text is owned by the website, not the app). */
export default function LegalScreen() {
  const { t } = useTranslation("common")
  const { openLink } = useExternalLink()
  const row = (label: string, url: string) => (
    <ListRow
      leading={
        <IconWell>
          <Icon name="document" size={18} color={colors.neutralText} />
        </IconWell>
      }
      title={label}
      onPress={() => void openLink(url, label)}
    />
  )
  return (
    <ScreenScroll edges={["left", "right"]}>
      <View>
        <ListGroup>
          {row(t("more.termsOfService"), LEGAL_URLS.terms)}
          {row(t("more.privacyPolicy"), LEGAL_URLS.privacy)}
        </ListGroup>
      </View>
    </ScreenScroll>
  )
}
