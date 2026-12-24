"use client"
import * as React from "react"
import { Skeleton } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { verifiedFactorId } from "@/lib/two-step"
import { EnrolTwoStep } from "./enrol"

/** A business that requires two-step sign-in shows the setup instead of its pages until the person has it. */
export function RequireTwoStep({ required, children }: { required: boolean; children: React.ReactNode }) {
  const { t } = useT()
  const [state, setState] = React.useState<"checking" | "ok" | "enrol">("checking")
  React.useEffect(() => {
    if (!required) return
    let live = true
    verifiedFactorId().then((f) => live && setState(f ? "ok" : "enrol")).catch(() => live && setState("ok"))
    return () => { live = false }
  }, [required])

  if (!required || state === "ok") return <>{children}</>
  if (state === "checking") return <Skeleton className="h-40" />
  return (
    <div className="mx-auto max-w-md space-y-4 rounded-[20px] bg-white p-5">
      <h1 className="text-xl font-bold tracking-tight text-ink">{t("twoStep.required.title")}</h1>
      <p className="text-sm text-ink-2">{t("twoStep.required.body")}</p>
      <EnrolTwoStep onDone={() => setState("ok")} />
    </div>
  )
}
