"use client"
import * as React from "react"
import Link from "next/link"
import { ConfirmDialog, LogOut, MessageSquare,  buttonVariants, cn, useToast } from "@ciuna/ui-web"
import { api, ApiError } from "@/lib/api"
import { useErrorText, useT } from "@/lib/i18n"
import { BackLink, Group, ListRow, Note } from "@/components/money/ui"
import { SectionHeader } from "@/components/settings/section-header"
import { TwoStepGroup } from "@/components/settings/two-step"

/** Security for a web account: sign out of other devices. PIN and Face ID belong to the phone app. Closing a business goes through support. */
export function SecuritySection() {
  const { t } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const [confirm, setConfirm] = React.useState(false)
  const [busy, setBusy] = React.useState(false)

  async function signOutOthers() {
    setBusy(true)
    try {
      await api("/api/auth/sign-out-others", { method: "POST", json: {}, merchantId: null })
      toast.show(t("security.signedOutOthers"))
    } catch (e) { toast.show(errText(e instanceof ApiError ? e.code : undefined), "error") }
    finally { setBusy(false); setConfirm(false) }
  }

  const subject = encodeURIComponent(t("security.closeSubject"))
  return (
    <div className="w-full">
      <SectionHeader back={<BackLink href="/settings" label={t("action.back")} />} title={t("security.title")} description={t("security.lead")} />
      <div className="space-y-6">
        <TwoStepGroup />
        <Group title={t("security.devicesTitle")}>
          <ListRow icon={<LogOut aria-hidden />} title={t("security.signOutOthers")} meta={t("security.signOutOthersHint")} onClick={() => setConfirm(true)} chevron />
        </Group>
        <Group title={t("security.closeTitle")}>
          <div className="space-y-3 p-4">
            <Note icon={<MessageSquare aria-hidden />}>{t("security.closeNote")}</Note>
            <Link href={`/support/new?topic=account&subject=${subject}`} className={cn(buttonVariants({ variant: "secondary" }), "w-full")}>{t("security.closeCta")}</Link>
          </div>
        </Group>
      </div>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={t("security.signOutOthersTitle")}
        description={t("security.signOutOthersBody")}
        confirmLabel={t("security.signOutOthersConfirm")}
        cancelLabel={t("action.cancel")}
        destructive
        busy={busy}
        onConfirm={() => void signOutOthers()}
      />
    </div>
  )
}
