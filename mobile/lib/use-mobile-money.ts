import { useEffect, useState } from "react"
import { MOBILE_MONEY } from "@ciuna/shared"
import { supabase } from "@/lib/supabase"

/** Currencies Office has switched mobile money payouts on for. Empty before mobile-money.sql has run. */
export function useMobileMoneyCurrencies(): Set<string> {
  const [codes, setCodes] = useState<Set<string>>(new Set())
  useEffect(() => {
    let on = true
    void supabase
      .from("currencies")
      .select("code")
      .eq("mobile_money_payouts", true)
      .then(({ data }) => {
        if (on && data) setCodes(new Set(data.map((c: { code: string }) => c.code).filter((c) => MOBILE_MONEY[c])))
      })
    return () => {
      on = false
    }
  }, [])
  return codes
}
