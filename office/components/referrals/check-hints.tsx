import { StatusBadge } from "@/components/ui/status-badge"
import { t } from "@/lib/i18n"

export type ReferralFlag = "same_phone" | "same_recipient_account" | "many_signups"

const LABEL: Record<ReferralFlag, string> = {
  same_phone: "Same phone as inviter",
  same_recipient_account: "Sends to the same account as inviter",
  many_signups: "Many sign-ups in a day",
}

/** Hints on one invited account (api/lib/office/referral-flags.ts). */
export function CheckHints({ flags }: { flags?: ReferralFlag[] }) {
  if (!flags?.length) return null
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {flags.map((f) => <StatusBadge key={f} tone="warning">{t(LABEL[f])}</StatusBadge>)}
    </span>
  )
}
