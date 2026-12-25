import { useEffect, useMemo, useRef, useState } from "react"
import { AppState } from "react-native"
import {
  BITBANKER_QUOTE_PREVIEW_DEBOUNCE_MS,
  bitbankerQuotePreviewMatchesInput,
} from "../../packages/shared/src/bitbanker/quote-preview-match"
import {
  bitbankerQuotePreviewAmount,
  type SendRange,
} from "../../packages/shared/src/money/send-amount-limits"
import {
  QUOTE_FEES_UNAVAILABLE,
  noticeForQuotePreviewFailure,
  noticeForQuotePreviewNetworkFailure,
  type SendQuotePreviewNotice,
} from "./bitbanker-quote-notice"
import { fetchWithAuth } from "./api"

export type BitbankerQuotePreview = {
  sendAmount: number
  sendCurrency: string
  receiveCurrency: string
  receiveAmount: number
  exchangeRate: number
  feeAmount: number
  feeType: string
  paymentProcessingFee: number
  totalAmount: number
}

/** Waits between tries. The last one repeats for as long as the person stays on this amount. */
const RETRY_AFTER_MS = [1000, 2500, 5000, 10000, 20000, 30000]
/** The screen says it is taking longer only after this many failed tries, so a short drop never shows. */
const QUIET_TRIES = 3
/** After this many (about 40 seconds) the line says the fee cannot be had right now. */
const DOWN_TRIES = 6
/** Without a connection a try costs nothing, so the fee comes back soon after the connection does. */
const OFFLINE_RETRY_MS = 8000

export function useBitbankerQuotePreview(opts: {
  enabled: boolean
  sendAmount: string
  sendCurrency: string
  receiveCurrency: string
  /** The smallest and largest transfer: outside it no fee is asked for. */
  range: SendRange
}) {
  const [preview, setPreview] = useState<BitbankerQuotePreview | null>(null)
  const [notice, setNotice] = useState<SendQuotePreviewNotice | null>(null)
  const [loading, setLoading] = useState(false)
  const requestId = useRef(0)
  const hasPreviewRef = useRef(false)
  hasPreviewRef.current = Boolean(preview)

  const previewAmount = bitbankerQuotePreviewAmount(opts.sendAmount, opts.range)

  const inputKey = useMemo(
    () => `${opts.sendCurrency}:${opts.receiveCurrency}:${previewAmount ?? "idle"}`,
    [opts.sendCurrency, opts.receiveCurrency, previewAmount],
  )

  useEffect(() => {
    if (!opts.enabled) {
      setPreview(null)
      setNotice(null)
      setLoading(false)
      return
    }

    if (previewAmount == null || !Number.isFinite(previewAmount) || previewAmount <= 0) {
      setPreview(null)
      setNotice(null)
      setLoading(false)
      return
    }

    const amount = previewAmount
    const sendCurrency = opts.sendCurrency
    const receiveCurrency = opts.receiveCurrency
    const id = ++requestId.current
    setLoading(!hasPreviewRef.current)
    setNotice(null)

    let timer: ReturnType<typeof setTimeout> | undefined
    let stopped = false
    const current = () => !stopped && requestId.current === id
    /** No fee yet: keep asking. Anything the person must change first: say it and stop. */
    const failed = (tries: number, reason: SendQuotePreviewNotice) => {
      setPreview(null)
      const waiting = reason.messageKey === QUOTE_FEES_UNAVAILABLE
      const quiet = waiting && tries + 1 < QUIET_TRIES
      setLoading(quiet)
      if (!quiet) setNotice(waiting && !reason.cause && tries + 1 >= DOWN_TRIES ? { ...reason, cause: "down" } : reason)
      const wait = RETRY_AFTER_MS[Math.min(tries, RETRY_AFTER_MS.length - 1)]
      if (waiting) askIn(reason.cause === "offline" ? Math.min(wait, OFFLINE_RETRY_MS) : wait, tries + 1)
    }
    const askIn = (ms: number, tries: number) => {
      timer = setTimeout(() => {
        // Nobody is looking (another app or browser tab): wait instead of asking.
        if (tries > 0 && AppState.currentState !== "active") askIn(2000, tries)
        else ask(tries)
      }, ms)
    }
    const ask = (tries: number) => {
      void (async () => {
        try {
          const res = await fetchWithAuth("/api/send/quotes/preview", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              sendAmount: amount,
              sendCurrency,
              receiveCurrency,
            }),
          })
          const body = (await res.json().catch(() => ({}))) as {
            error?: string
            errorCode?: string
            preview?: BitbankerQuotePreview
          }
          if (!current()) return
          if (!res.ok) {
            if (__DEV__) {
              console.warn("[quote-preview]", res.status, body.error ?? res.statusText)
            }
            failed(tries, noticeForQuotePreviewFailure(res.status, body.error, body.errorCode))
            return
          }
          const p = body.preview
          if (!p) {
            failed(tries, noticeForQuotePreviewFailure(400, "Invalid preview response"))
            return
          }
          setPreview(p)
          setNotice(null)
          setLoading(false)
        } catch {
          if (current()) failed(tries, noticeForQuotePreviewNetworkFailure())
        }
      })()
    }
    askIn(BITBANKER_QUOTE_PREVIEW_DEBOUNCE_MS, 0)

    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [opts.enabled, inputKey, previewAmount, opts.sendCurrency, opts.receiveCurrency])

  const previewForDisplay = useMemo(() => {
    if (!preview || previewAmount == null) return null
    const corridor = {
      sendCurrency: opts.sendCurrency,
      receiveCurrency: opts.receiveCurrency,
    }
    const previewSend = preview.sendCurrency?.trim().toUpperCase()
    const previewRecv = preview.receiveCurrency?.trim().toUpperCase()
    const sendOk = !previewSend || previewSend === corridor.sendCurrency.trim().toUpperCase()
    const recvOk = !previewRecv || previewRecv === corridor.receiveCurrency.trim().toUpperCase()
    if (!sendOk || !recvOk) return null
    const key = { sendAmount: previewAmount, ...corridor }
    if (bitbankerQuotePreviewMatchesInput(preview, key)) return preview
    if (loading) return preview
    return null
  }, [preview, previewAmount, loading, opts.sendCurrency, opts.receiveCurrency])

  const parsedSend = Number(opts.sendAmount)

  const feesConfirmed = Boolean(
    preview &&
      !loading &&
      !notice &&
      bitbankerQuotePreviewMatchesInput(preview, {
        sendAmount: parsedSend,
        sendCurrency: opts.sendCurrency,
        receiveCurrency: opts.receiveCurrency,
      }),
  )
  const feesPending = opts.enabled && !feesConfirmed && !notice

  return {
    preview: previewForDisplay,
    notice,
    loading,
    feesPending,
    feesConfirmed,
    hasFreshPreview: feesConfirmed,
  }
}