/** Where the Terms and Privacy policy are hosted: the same pages the Ciuna app opens. Override per build with NEXT_PUBLIC_LEGAL_BASE_URL. */
const BASE = (process.env.NEXT_PUBLIC_LEGAL_BASE_URL || "https://www.ciuna.com").replace(/\/+$/, "")

export const LEGAL_URLS = { terms: `${BASE}/terms`, privacy: `${BASE}/privacy` } as const
