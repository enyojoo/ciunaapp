import { adminRoute } from "@/lib/merchant/http"
import { check } from "@/lib/merchant/errors"
import { createServerClient } from "@/lib/supabase"
import { accountKey, referralFlags, type Invited } from "@/lib/office/referral-flags"

export const dynamic = "force-dynamic"

const PAGE = 1000
const chunks = <T,>(list: T[], size = 200) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size))

async function all(build: (from: number, to: number) => PromiseLike<{ data: any[] | null; error: any }>): Promise<any[]> {
  const rows: any[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1)
    check(error)
    rows.push(...(data || []))
    if ((data || []).length < PAGE) return rows
  }
}

/** `{ flags: { [invitedUserId]: ["same_phone", ...] } }`. Phone numbers and accounts never leave the server. */
export const GET = adminRoute("finance.manage", async () => {
  const db = createServerClient()
  const invited: Invited[] = await all((a, b) => db.from("users").select("id,referred_by_user_id,phone,created_at").not("referred_by_user_id", "is", null).order("id").range(a, b))
  const inviters = [...new Set(invited.map((u) => u.referred_by_user_id))]
  const phones = new Map<string, string | null>()
  for (const ids of chunks(inviters)) {
    const { data, error } = await db.from("users").select("id,phone").in("id", ids)
    check(error)
    for (const u of data || []) phones.set(u.id, u.phone)
  }
  const accounts = new Map<string, Set<string>>()
  for (const ids of chunks([...new Set([...inviters, ...invited.map((u) => u.id)])])) {
    for (const r of await all((a, b) => db.from("recipients").select("user_id,account_number,iban").in("user_id", ids).order("id").range(a, b))) {
      for (const key of [accountKey(r.account_number), accountKey(r.iban)]) {
        if (!key) continue
        const set = accounts.get(r.user_id)
        if (set) set.add(key)
        else accounts.set(r.user_id, new Set([key]))
      }
    }
  }
  return { flags: referralFlags(invited, phones, accounts) }
})
