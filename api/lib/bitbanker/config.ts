export type BitbankerEnvironment = "sandbox" | "production"

export function bitbankerEnvironment(): BitbankerEnvironment {
  const raw = String(process.env.BITBANKER_ENVIRONMENT || "sandbox").trim().toLowerCase()
  return raw === "production" ? "production" : "sandbox"
}

const BITBANKER_PROD_BASE = "https://api.aws.bitbanker.org/latest"
/** Verified sandbox host (no `/latest` suffix). */
const BITBANKER_SANDBOX_BASE = "https://ext-api.dev.bitbanker.ru"
/** Finland VM (`api/bb-relay`). Production always uses this unless BITBANKER_RELAY_URL is set. */
const BITBANKER_PROD_RELAY = "https://bb-relay.ciuna.com"

export function bitbankerApiBaseUrl(): string {
  const fromEnv = process.env.BITBANKER_API_BASE_URL?.trim()
  if (fromEnv) return fromEnv.replace(/\/$/, "")
  return bitbankerEnvironment() === "production" ? BITBANKER_PROD_BASE : BITBANKER_SANDBOX_BASE
}

export function bitbankerCredentials(): { apiKey: string; apiSecret: string } {
  const apiKey = process.env.BITBANKER_API_KEY?.trim()
  const apiSecret = process.env.BITBANKER_API_SECRET?.trim()
  if (!apiKey || !apiSecret) {
    throw new Error("Bitbanker is not configured (BITBANKER_API_KEY / BITBANKER_API_SECRET missing)")
  }
  return { apiKey, apiSecret }
}

export function isBitbankerConfigured(): boolean {
  return Boolean(process.env.BITBANKER_API_KEY?.trim() && process.env.BITBANKER_API_SECRET?.trim())
}

/** Finland VM relay (same pattern as easner `yc-relay`). Production default; sandbox is direct unless set. */
export function bitbankerRelayUrl(): string {
  const raw = process.env.BITBANKER_RELAY_URL
  if (raw != null && raw.trim() !== "") {
    const v = raw.trim().toLowerCase()
    if (v === "off" || v === "0" || v === "false" || v === "no") return ""
    return raw.trim().replace(/\/$/, "")
  }
  return bitbankerEnvironment() === "production" ? BITBANKER_PROD_RELAY : ""
}

export function bitbankerRelaySecret(): string {
  return (process.env.BITBANKER_RELAY_SECRET || process.env.BB_RELAY_SECRET || "").trim()
}
