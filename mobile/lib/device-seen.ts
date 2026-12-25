import { Platform } from "react-native"
import * as Device from "expo-device"
import { fetchWithAuth } from "@/lib/api"

const EVERY_MS = 10 * 60_000
let last: { user: string; at: number } | null = null

/**
 * Tells the server which device this session is on, for Account > Security > Signed-in devices. At most once in ten
 * minutes unless `force`. A device that was signed out from another one finds out here and returns to sign-in.
 */
export async function reportDevice(userId: string, force = false): Promise<void> {
  if (!force && last?.user === userId && Date.now() - last.at < EVERY_MS) return
  last = { user: userId, at: Date.now() }
  try {
    await fetchWithAuth("/api/account/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ platform: Platform.OS, device: Platform.OS === "web" ? null : Device.modelName }),
    })
  } catch {
    last = null // Offline: try again next time.
  }
}
