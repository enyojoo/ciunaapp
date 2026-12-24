"use client"

import { useCallback, useEffect, useState } from "react"
import { api } from "@/components/merchants/merchant-lib"

export interface TransferHold { transaction_id: string; reason: string; held_at: string; held_by: string | null; release_note: string | null; released_at: string | null; released_by: string | null }
interface Answer { available: boolean; holds: TransferHold[]; transactions: any[] }

const CHANGED = "office:transfer-holds"
/** Call after holding or releasing, so every open view reads the holds again. */
export const holdsChanged = () => window.dispatchEvent(new Event(CHANGED))

/**
 * Open holds (or, with an id, one transfer's history). `available` stays false until the database can keep holds, so no
 * control shows that could not save.
 */
export function useTransferHolds(id?: string) {
  const [answer, setAnswer] = useState<Answer>({ available: false, holds: [], transactions: [] })
  const load = useCallback(async () => {
    const r = await api<Answer>(`/api/admin/transactions/holds${id ? `?id=${encodeURIComponent(id)}` : ""}`)
    if (r.ok && r.data.available === true) setAnswer({ available: true, holds: r.data.holds || [], transactions: r.data.transactions || [] })
  }, [id])
  useEffect(() => {
    void load()
    window.addEventListener(CHANGED, load)
    return () => window.removeEventListener(CHANGED, load)
  }, [load])
  const open = (transactionId: string) => answer.holds.find((h) => h.transaction_id === transactionId && !h.released_at) ?? null
  return { ...answer, open }
}
