import { api } from "@/components/merchants/merchant-lib"
import { isPendingApproval } from "./pending-approval"

/** A write through the API (checked and audited there). Throws with a readable message when it is refused. */
export async function officeWrite<T = any>(path: string, method: "POST" | "PUT" | "PATCH" | "DELETE", body?: unknown): Promise<{ pending: boolean; data: T }> {
  const init: RequestInit = { method }
  if (body instanceof FormData) init.body = body
  else if (body !== undefined) init.body = JSON.stringify(body)
  const r = await api<T>(path, init)
  if (!r.ok) throw new Error(r.error)
  return { pending: isPendingApproval(r.data), data: r.data }
}
