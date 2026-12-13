import { Platform, Share } from "react-native"
import * as Clipboard from "expo-clipboard"
import { useTranslation } from "react-i18next"
import { useToast } from "@/components/toast-provider"

/**
 * Shares a piece of text. Phones open the share sheet. Browsers without Web Share (desktop Chrome, Firefox) cannot, so the
 * text is copied and the person is told. A closed sheet is not an error.
 */
export function useShareText() {
  const { t } = useTranslation("app")
  const { showSuccess } = useToast()
  return async (message: string) => {
    try {
      if (Platform.OS === "web") {
        const nav = typeof navigator !== "undefined" ? (navigator as Navigator & { share?: (d: { text: string }) => Promise<void> }) : null
        if (nav?.share) return await nav.share({ text: message })
        await Clipboard.setStringAsync(message)
        showSuccess(t("share.textCopied", { defaultValue: "Copied. Paste it where you want to share it." }))
        return
      }
      await Share.share({ message })
    } catch {
      /* the person closed the share sheet */
    }
  }
}
