import { useCallback } from "react"
import { Platform } from "react-native"
import { useFocusEffect, useLocalSearchParams, useNavigation } from "expo-router"
import { HubCartView } from "@/components/hub-cart-view"

type StackState = { key: string; index: number; routes: { key: string; name: string }[] }

/** The cart is a sheet over the store (MobileCart); a deep link with no store behind it opens it as a full screen. */
export default function HubCartScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  useCloseWhenLeft()
  return <HubCartView line={String(slug || "").toLowerCase() as "food" | "mart"} />
}

/**
 * On a phone the open sheet sits above everything: a screen opened from a notification or a link would load behind it,
 * unseen. So when anything else takes the focus, the sheet removes itself.
 */
function useCloseWhenLeft() {
  const navigation = useNavigation()
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === "web") return
      return () => {
        const state = navigation.getState() as unknown as StackState | undefined
        const routes = state?.routes.filter((r) => r.name !== "[slug]/cart")
        if (!state || !routes || routes.length === 0 || routes.length === state.routes.length) return
        navigation.dispatch({ type: "RESET", target: state.key, payload: { ...state, routes, index: routes.length - 1 } } as never)
      }
    }, [navigation]),
  )
}
