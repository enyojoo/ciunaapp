import { useEffect, type RefObject } from "react"
import { Keyboard, Platform, type ScrollView } from "react-native"

/** Chats: once the keyboard is up the list is shorter, so bring the newest message back into view. */
export function useFollowKeyboard(scroller: RefObject<ScrollView | null>) {
  useEffect(() => {
    if (Platform.OS === "web") return
    const sub = Keyboard.addListener("keyboardDidShow", () => scroller.current?.scrollToEnd({ animated: true }))
    return () => sub.remove()
  }, [scroller])
}
