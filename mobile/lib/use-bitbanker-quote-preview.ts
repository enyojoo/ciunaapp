import { useEffect, useMemo, useRef, useState } from "react"
import {
  BITBANKER_QUOTE_PREVIEW_DEBOUNCE_MS,
  bitbankerQuotePreviewMatchesInput,
} from "../../packages/shared/src/bitbanker/quote-preview-match"
import {
  bitbankerQuotePreviewAmount,
  type SendRange,
} from "../../packages/shared/src/money/send-amount-limits"
import {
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
  const [attempt, setAttempt] = useState(0)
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

    const timer = setTimeout(() => {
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
          if (requestId.current !== id) return
          if (!res.ok) {
            if (__DEV__) {
              console.warn("[quote-preview]", res.status, body.error ?? res.statusText)
            }
            setPreview(null)
            setNotice(noticeForQuotePreviewFailure(res.status, body.error, body.errorCode))
            return
          }
          const p = body.preview
          if (!p) {
            setPreview(null)
            setNotice(noticeForQuotePreviewFailure(400, "Invalid preview response"))
            return
          }
          setPreview(p)
          setNotice(null)
        } catch {
          if (requestId.current !== id) return
          setPreview(null)
          setNotice(noticeForQuotePreviewNetworkFailure())
        } finally {
          if (requestId.current === id) setLoading(false)
        }
      })()
    }, BITBANKER_QUOTE_PREVIEW_DEBOUNCE_MS)

    return () => {
      clearTimeout(timer)
    }
  }, [opts.enabled, attempt, inputKey, previewAmount, opts.sendCurrency, opts.receiveCurrency])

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
    /** Ask again for the same amount. */
    retry: () => setAttempt((n) => n + 1),
  }
}