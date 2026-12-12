/**
 * Where the Terms and Privacy policy are hosted. One place, so a domain change is one edit. Override per build with
 * EXPO_PUBLIC_LEGAL_BASE_URL (for example the staging site) without touching code.
 */
const BASE = (process.env.EXPO_PUBLIC_LEGAL_BASE_URL || "https://www.ciuna.com").replace(/\/+$/, "")

export const LEGAL_URLS = {
  terms: `${BASE}/terms`,
  privacy: `${BASE}/privacy`,
} as const
