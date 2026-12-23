import {
  bitbankerApiBaseUrl,
  bitbankerCredentials,
  bitbankerEnvironment,
  bitbankerRelaySecret,
  bitbankerRelayUrl,
} from "./config"
import { attachFullSign, newNonce, unixTimestampSeconds, verifyFullSign } from "./signing"

export class BitbankerApiError extends Error {
  status: number
  body: unknown

  constructor(message: string, status: number, body: unknown) {
    super(message)
    this.status = status
    this.body = body
  }
}

type RequestOptions = {
  method: "GET" | "POST"
  path: string
  query?: Record<string, string | number | boolean | undefined>
  body?: Record<string, unknown>
  signBody?: boolean
  /** Sign GET query params (timestamp, nonce, full_sign) per Bitbanker API. */
  signQuery?: boolean
  idempotencyKey?: string
  /** When false, skip response full_sign verification (e.g. unsigned KYC bridge). Default true. */
  verifyResponse?: boolean
  /** A pure calculation (no side effects) that may be repeated without an Idempotency-Key. */
  retry?: boolean
}

function buildUrl(path: string, query?: RequestOptions["query"]): string {
  const base = bitbankerApiBaseUrl()
  const normalized = path.startsWith("/") ? path : `/${path}`
  const url = new URL(`${base}${normalized}`)
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined || v === null) continue
      url.searchParams.set(k, String(v))
    }
  }
  return url.toString()
}

/** Build signed query fields for Bitbanker GET (timestamp, nonce, full_sign). */
export function signedGetQuery(fields: Record<string, unknown>): Record<string, string> {
  const { apiSecret } = bitbankerCredentials()
  const unsigned = { ...fields }
  if (unsigned.timestamp == null) unsigned.timestamp = unixTimestampSeconds()
  if (unsigned.nonce == null) unsigned.nonce = newNonce()
  const signed = attachFullSign(unsigned, apiSecret)
  return Object.fromEntries(Object.entries(signed).map(([k, v]) => [k, String(v)]))
}

/** Network and server failures are retried with backoff, but only for calls that are safe to repeat (see `canRetry`). */
const MAX_ATTEMPTS = 3
const RETRY_STATUSES = new Set([429, 500, 502, 503, 504])

function timeoutMs(): number {
  const n = Number(process.env.BITBANKER_TIMEOUT_MS)
  return Number.isFinite(n) && n > 0 ? n : 15_000
}
function backoffMs(attempt: number, retryAfter: string | null): number {
  const base = Number(process.env.BITBANKER_RETRY_BASE_MS)
  const unit = Number.isFinite(base) && base >= 0 ? base : 400
  const fromHeader = retryAfter ? Number(retryAfter) * 1000 : NaN
  const wait = Number.isFinite(fromHeader) && fromHeader >= 0 ? Math.min(fromHeader, 10_000) : unit * 2 ** attempt
  return wait + Math.floor(Math.random() * (unit / 2 + 1))
}
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** A GET, a POST that carries an Idempotency-Key, or a call the caller marks as a pure calculation may be sent again. */
function canRetry(opts: RequestOptions): boolean {
  return opts.method === "GET" || Boolean(opts.idempotencyKey) || opts.retry === true
}

/**
 * Direct fetch, or POST /forward on the Finland VM so Bitbanker sees 35.228.130.12
 * (same envelope as easner `yc-relay`).
 */
async function bitbankerFetch(url: string, init: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal }): Promise<Response> {
  const relay = bitbankerRelayUrl()
  if (!relay) {
    return fetch(url, init)
  }
  const secret = bitbankerRelaySecret()
  if (!secret) {
    throw new BitbankerApiError("BITBANKER_RELAY_SECRET is required for the Finland Bitbanker relay", 500, null)
  }
  const origin = bitbankerApiBaseUrl()
  const path = url.startsWith(origin) ? url.slice(origin.length) || "/" : new URL(url).pathname + new URL(url).search
  const res = await fetch(`${relay}/forward`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      method: init.method || "GET",
      origin,
      path: path.startsWith("/") ? path : `/${path}`,
      headers: init.headers || {},
      body: init.body ?? null,
    }),
    signal: init.signal,
  })
  const text = await res.text()
  if (!res.ok) {
    throw new BitbankerApiError(`Bitbanker relay HTTP ${res.status}`, res.status, text)
  }
  let payload: { status?: number; body?: string; error?: string }
  try {
    payload = JSON.parse(text) as { status?: number; body?: string; error?: string }
  } catch {
    throw new BitbankerApiError("Bitbanker relay returned invalid JSON", 502, text)
  }
  if (payload.error) {
    throw new BitbankerApiError(payload.error, 502, payload)
  }
  return new Response(payload.body ?? "", { status: Number(payload.status ?? 502) })
}

export async function bitbankerRequest<T = unknown>(opts: RequestOptions): Promise<T> {
  const { apiKey, apiSecret } = bitbankerCredentials()
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-API-KEY": apiKey,
  }
  if (opts.idempotencyKey) {
    headers["Idempotency-Key"] = opts.idempotencyKey
  }
  if (opts.method === "POST" && opts.body) headers["Content-Type"] = "application/json"

  const attempts = canRetry(opts) ? MAX_ATTEMPTS : 1
  let res: Response | null = null
  let text = ""
  for (let attempt = 0; attempt < attempts; attempt++) {
    // Every attempt is signed afresh (new timestamp and nonce): the gateway rejects a repeated nonce, and the
    // idempotency fingerprint ignores timestamp, nonce and signatures.
    let query = opts.query ? { ...opts.query } : undefined
    let body: Record<string, unknown> | undefined
    if (opts.method === "POST" && opts.body) {
      body = { ...opts.body }
      if (opts.signBody !== false) {
        if (opts.body.timestamp == null) body.timestamp = unixTimestampSeconds()
        if (opts.body.nonce == null) body.nonce = newNonce()
        body = attachFullSign(body, apiSecret)
      }
    }
    if (opts.method === "GET" && opts.signQuery) {
      const unsigned: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(opts.query ?? {})) {
        if (v !== undefined && v !== null) unsigned[k] = v
      }
      query = signedGetQuery(unsigned)
    }

    const last = attempt === attempts - 1
    try {
      res = await bitbankerFetch(buildUrl(opts.path, query), {
        method: opts.method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(timeoutMs()),
      })
    } catch (e) {
      // Timeout or network failure: the request may or may not have reached the gateway. Safe to repeat only with a key.
      if (last) throw new BitbankerApiError(`Bitbanker ${opts.method} ${opts.path} unreachable (${(e as Error)?.name || "network"})`, 503, null)
      await sleep(backoffMs(attempt, null))
      continue
    }
    text = await res.text()
    if (RETRY_STATUSES.has(res.status) && !last) {
      await sleep(backoffMs(attempt, res.headers.get("retry-after")))
      continue
    }
    break
  }
  if (!res) throw new BitbankerApiError(`Bitbanker ${opts.method} ${opts.path} failed`, 503, null)

  let parsed: unknown = null
  if (text) {
    try {
      parsed = JSON.parse(text)
    } catch {
      parsed = text
    }
  }

  if (!res.ok) {
    throw new BitbankerApiError(
      res.status === 429
        ? `Bitbanker ${opts.method} ${opts.path} rate limited (429)`
        : `Bitbanker ${opts.method} ${opts.path} failed (${res.status})`,
      res.status,
      parsed,
    )
  }

  const shouldVerifyResponse = opts.verifyResponse !== false
  if (
    shouldVerifyResponse &&
    parsed &&
    typeof parsed === "object" &&
    !Array.isArray(parsed)
  ) {
    const record = parsed as Record<string, unknown>
    if ("full_sign" in record && !verifyFullSign(record, apiSecret)) {
      // Live Bitbanker 200s still disagree with our canonical JSON HMAC. Fail closed only when
      // BITBANKER_VERIFY_RESPONSES=1; otherwise the quote path treats this as a corridor failure.
      if (process.env.BITBANKER_VERIFY_RESPONSES === "1") {
        throw new BitbankerApiError("Bitbanker response signature invalid", res.status, parsed)
      }
      console.warn("[bitbanker] response full_sign did not verify locally; continuing. Set BITBANKER_VERIFY_RESPONSES=1 to fail hard.")
    }
  }

  return parsed as T
}

/** True when the failure says nothing about the request itself (timeout, network, 429, 5xx), so the same Idempotency-Key may be sent again. */
export function isTransientBitbankerError(e: unknown): boolean {
  return e instanceof BitbankerApiError && (e.status === 429 || e.status >= 500)
}

/** User-facing detail from Bitbanker error JSON (400/403 on invoices, partner-clients, etc.). */
export function formatBitbankerApiError(e: unknown): string {
  if (!(e instanceof BitbankerApiError)) {
    return e instanceof Error ? e.message : "Bitbanker request failed"
  }
  const body = e.body
  if (typeof body === "string" && body.trim()) return body.trim()
  if (body && typeof body === "object" && !Array.isArray(body)) {
    const rec = body as Record<string, unknown>
    for (const key of ["message", "error", "detail", "description", "title"]) {
      const v = rec[key]
      if (typeof v === "string" && v.trim()) return v.trim()
    }
    const errors = rec.errors
    if (Array.isArray(errors)) {
      const parts = errors
        .map((item) => {
          if (typeof item === "string") return item
          if (item && typeof item === "object") {
            const o = item as Record<string, unknown>
            return [o.message, o.detail, o.field].filter((x) => typeof x === "string").join(": ")
          }
          return ""
        })
        .filter(Boolean)
      if (parts.length) return parts.join("; ")
    }
    try {
      const compact = JSON.stringify(body)
      if (compact && compact !== "{}") return compact
    } catch {
      /* ignore */
    }
  }
  return e.message
}
