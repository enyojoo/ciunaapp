/**
 * Error reporting without a vendor: personal and secret data is removed, then one structured log line is written (Vercel logs).
 */

const PATTERNS: [RegExp, string][] = [
  [/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [token]"],
  [/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*/g, "[jwt]"],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]"],
  [/\b(?:\d[ -]?){13,19}\b/g, "[number]"],
  [/\+?\d[\d\s().-]{8,}\d/g, "[phone]"],
  [/(api[_-]?key|secret|token|password|authorization)(["']?\s*[:=]\s*["']?)[^\s"',}]+/gi, "$1$2[redacted]"],
]

export function scrub(text: string): string {
  return PATTERNS.reduce((s, [re, to]) => s.replace(re, to), text)
}

export type ErrorEvent = {
  source: "api" | "mobile" | "seller" | "office"
  message: string
  stack?: string
  route?: string
  requestId?: string
  release?: string
  level?: "error" | "warning" | "fatal"
}

export async function reportError(e: ErrorEvent): Promise<void> {
  const clean: ErrorEvent = { ...e, message: scrub(e.message).slice(0, 500), stack: e.stack ? scrub(e.stack).slice(0, 4000) : undefined }
  console.error("ERROR_REPORT", JSON.stringify({ source: clean.source, route: clean.route, requestId: clean.requestId, message: clean.message }))
}
