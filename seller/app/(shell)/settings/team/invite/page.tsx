"use client"
import { useRouter } from "next/navigation"
import { PageHeader } from "@ciuna/ui-web"
import { SellerNoAccess } from "@/components/no-access"
import { useSeller } from "@/lib/session"
import { useT } from "@/lib/i18n"
import { BackLink, StickyBar } from "@/components/money/ui"
import { useInviteForm } from "@/components/team/invite-form"

/** The invite form as a page of its own, for old links; inside Team it opens in the right-hand sheet. */
export default function InvitePage() {
  const { merchant, can } = useSeller()
  const { t } = useT()
  const router = useRouter()
  const { form, submit } = useInviteForm(() => router.push("/settings?tab=team"))
  if (!merchant) return null
  if (!can("team")) return <SellerNoAccess />

  return (
    <>
      <PageHeader back={<BackLink href="/settings?tab=team" label={t("action.back")} />} title={t("team.inviteShort")} />
      <div className="max-w-xl pb-20 md:pb-0">{form}</div>
      <StickyBar>{submit}</StickyBar>
    </>
  )
}
