/** Hints for a person to check on referrals. Computed on read from what is stored; nothing is ever changed or blocked. */
export type ReferralFlag = "same_phone" | "same_recipient_account" | "many_signups"

/** This many sign-ups from one inviter inside the window is worth a look. */
export const BURST_COUNT = 5
export const BURST_WINDOW_MS = 24 * 3600_000

export interface Invited { id: string; referred_by_user_id: string; phone?: string | null; created_at: string }

const phoneKey = (v: unknown) => {
  const d = String(v ?? "").replace(/\D/g, "")
  return d.length >= 10 ? d.slice(-10) : ""
}
export const accountKey = (v: unknown) => {
  const s = String(v ?? "").replace(/[\s-]/g, "").toUpperCase()
  return s.length >= 8 ? s : ""
}

/** Flags per invited account id. `phones` covers inviters; `accounts` maps a user to the accounts they send to. */
export function referralFlags(invited: Invited[], phones: Map<string, string | null | undefined>, accounts: Map<string, Set<string>>): Record<string, ReferralFlag[]> {
  const out: Record<string, ReferralFlag[]> = {}
  const add = (id: string, flag: ReferralFlag) => { if (!out[id]?.includes(flag)) (out[id] ||= []).push(flag) }
  const byInviter = new Map<string, Invited[]>()
  for (const friend of invited) {
    const inviter = friend.referred_by_user_id
    const phone = phoneKey(friend.phone)
    if (phone && phone === phoneKey(phones.get(inviter))) add(friend.id, "same_phone")
    const theirs = accounts.get(inviter)
    if (theirs && [...(accounts.get(friend.id) || [])].some((a) => theirs.has(a))) add(friend.id, "same_recipient_account")
    const list = byInviter.get(inviter)
    if (list) list.push(friend)
    else byInviter.set(inviter, [friend])
  }
  for (const list of byInviter.values()) {
    const sorted = list.map((f) => ({ id: f.id, at: Date.parse(f.created_at) })).sort((a, b) => a.at - b.at)
    let from = 0
    for (let to = 0; to < sorted.length; to++) {
      while (sorted[to]!.at - sorted[from]!.at > BURST_WINDOW_MS) from++
      if (to - from + 1 >= BURST_COUNT) for (let i = from; i <= to; i++) add(sorted[i]!.id, "many_signups")
    }
  }
  return out
}
