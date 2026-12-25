import { Stack, useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { EmptyState } from "@/components/empty-state"
import { ScreenScroll } from "@/components/screen"

export default function NotFoundScreen() {
  const { t } = useTranslation("app")
  const router = useRouter()
  return (
    <>
      <Stack.Screen options={{ title: "" }} />
      <ScreenScroll edges={["left", "right"]}>
        <EmptyState
          art="search"
          title={t("missingPage.title", { defaultValue: "This page isn't here" })}
          body={t("missingPage.body", { defaultValue: "The link may be old, or the page has moved." })}
          actionLabel={t("missingPage.home", { defaultValue: "Go to Home" })}
          onAction={() => router.replace("/")}
        />
      </ScreenScroll>
    </>
  )
}
