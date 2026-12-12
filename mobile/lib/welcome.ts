import { useEffect, useState } from "react"
import AsyncStorage from "@react-native-async-storage/async-storage"

const KEY = "ciuna_welcome_seen_v1"

/** True once the person has confirmed region and language on the Welcome screen. `null` while it is being read. */
export function useWelcomeSeen(): boolean | null {
  const [seen, setSeen] = useState<boolean | null>(null)
  useEffect(() => {
    let live = true
    AsyncStorage.getItem(KEY)
      .then((v) => live && setSeen(v === "1"))
      .catch(() => live && setSeen(true))
    return () => {
      live = false
    }
  }, [])
  return seen
}

export async function markWelcomeSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, "1")
  } catch {
    // Best effort: worst case the Welcome screen shows once more.
  }
}
