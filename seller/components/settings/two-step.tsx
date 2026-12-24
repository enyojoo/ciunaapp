"use client"
import * as React from "react"
import { Lock } from "@ciuna/ui-web"
import { ConfirmDialog, SidePanel, StatusBadge, Switch, useToast } from "@ciuna/ui-web"
import { Group, ListRow } from "@/components/money/ui"
import { EnrolTwoStep } from "@/components/two-step/enrol"
import { api, ApiError } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { supabase } from "@/lib/supabase"
import { verifiedFactorId } from "@/lib/two-step"
import { useErrorText, useT } from "@/lib/i18n"

interface Policy { available: boolean; required: boolean; canChange: boolean }

/** Your own authenticator, and (for the owner) whether everyone in the business needs one. */
export function TwoStepGroup() {
  const { t } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const { refresh } = useSeller()
  const policy = useQuery<Policy>("security:policy", () => api("/api/merchant/security"))
  // undefined while unknown, null when not set up
  const [factor, setFactor] = React.useState<string | null | undefined>(undefined)
  const [enrolling, setEnrolling] = React.useState(false)
  const [removing, setRemoving] = React.useState(false)
  const [busy, setBusy] = React.useState(false)

  const load = React.useCallback(() => verifiedFactorId().then(setFactor).catch(() => setFactor(undefined)), [])
  React.useEffect(() => { void load() }, [load])

  async function remove() {
    if (!factor) return
    setBusy(true)
    const { error } = await supabase.auth.mfa.unenroll({ factorId: factor })
    if (error) toast.show(errText(undefined), "error")
    else { await supabase.auth.refreshSession(); await load(); toast.show(t("twoStep.off.done")) }
    setBusy(false); setRemoving(false)
  }
  async function require(required: boolean) {
    const before = policy.data
    if (!before) return
    policy.setData({ ...before, required })
    try { await api("/api/merchant/security", { method: "PUT", json: { required } }); await refresh() }
    catch (e) { policy.setData(before); toast.show(errText(e instanceof ApiError ? e.code : undefined), "error") }
  }

  const p = policy.data
  return (
    <Group title={t("twoStep.title")} footer={t("twoStep.footer")}>
      <ListRow
        icon={<Lock aria-hidden />}
        title={t("twoStep.app")}
        meta={t(factor ? (p?.required ? "twoStep.onRequired" : "twoStep.onHint") : "twoStep.offHint")}
        badge={factor ? <StatusBadge status="live" label={t("twoStep.on")} /> : undefined}
        chevron={factor !== undefined}
        onClick={factor === undefined ? undefined : () => (factor ? setRemoving(true) : setEnrolling(true))}
      />
      {p?.available && p.canChange ? (
        <ListRow
          title={t("twoStep.require")}
          meta={t(factor ? "twoStep.require.hint" : "twoStep.require.first")}
          trail={<Switch checked={p.required} disabled={!factor} onCheckedChange={(v) => void require(v)} label={t("twoStep.require")} />}
        />
      ) : null}
      <SidePanel open={enrolling} onOpenChange={setEnrolling} title={t("twoStep.setup.title")}>
        {enrolling ? <EnrolTwoStep onDone={() => { setEnrolling(false); void load(); toast.show(t("twoStep.on.done")) }} /> : null}
      </SidePanel>
      <ConfirmDialog open={removing} onOpenChange={setRemoving} title={t("twoStep.off.title")} description={t("twoStep.off.body")} confirmLabel={t("twoStep.off.confirm")} cancelLabel={t("action.cancel")} destructive busy={busy} onConfirm={() => void remove()} />
    </Group>
  )
}
