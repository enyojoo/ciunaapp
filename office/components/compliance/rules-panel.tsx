"use client"

import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Panel } from "@/components/office/panel"
import { api, jsonBody } from "@/components/merchants/merchant-lib"
import { usePermissions } from "@/lib/permissions"
import { t } from "@/lib/i18n"

interface Rule { key: string; enabled: boolean; params: Record<string, string | number> }

const RULES: Record<string, { title: string; about: string; fields: [string, string][] }> = {
  large_transfer: { title: "Large transfer", about: "One transfer at or above this amount.", fields: [["amount", "Amount"], ["currency", "Currency"]] },
  velocity: { title: "Many transfers quickly", about: "One customer sends this many transfers within the hours given.", fields: [["count", "Transfers"], ["hours", "Hours"]] },
  new_account: { title: "Large first transfers", about: "A new account sends at least this amount in its first days.", fields: [["amount", "Amount"], ["currency", "Currency"], ["days", "Days##rule"]] },
  shared_recipient: { title: "Same recipient, several customers", about: "Different customers pay the same account within the days given.", fields: [["count", "Customers"], ["days", "Days##rule"]] },
}

/** What raises an alert, and whether identity approvals need two people. Rules never stop a transfer by themselves. */
export function RulesPanel() {
  const { can } = usePermissions()
  const editable = can("compliance.manage")
  const [rules, setRules] = useState<Rule[] | null>(null)
  const [second, setSecond] = useState(false)
  const [available, setAvailable] = useState(true)
  const [message, setMessage] = useState<{ key: string; text: string; bad: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const r = await api<{ available: boolean; rules: Rule[]; secondReview: boolean }>("/api/admin/compliance/rules")
    if (!r.ok) { setMessage({ key: "", text: r.error, bad: true }); setRules([]); return }
    setAvailable(r.data.available === true)
    setRules([...(r.data.rules || [])].map((x) => ({ key: x.key, enabled: x.enabled === true, params: { ...x.params } })))
    setSecond(r.data.secondReview === true)
  }, [])
  useEffect(() => { void load() }, [load])

  const save = async (key: string, body: unknown) => {
    setBusy(true); setMessage(null)
    const r = await api("/api/admin/compliance/rules", jsonBody("PUT", body))
    setBusy(false)
    setMessage({ key, text: r.ok ? t("Saved") : r.error, bad: !r.ok })
    if (!r.ok) await load()
  }
  const edit = (key: string, change: (r: Rule) => Rule) => setRules((list) => list!.map((r) => (r.key === key ? change(r) : r)))
  const said = (key: string) => (message?.key === key ? <p role={message.bad ? "alert" : "status"} className={message.bad ? "text-sm text-destructive-text" : "text-sm text-success-text"}>{message.text}</p> : null)

  if (!rules) return <Skeleton className="h-40 w-full rounded-xl" aria-label={t("Loading rules")} />
  return (
    <div className="space-y-4">
      {!available ? <p role="status" className="rounded-md bg-warning-surface px-3 py-2 text-sm text-warning-text">{t("Alerts are not on yet: the database update office-controls.sql has not been run.")}</p> : null}
      {said("")}
      <p className="max-w-2xl text-sm text-muted-foreground">{t("A rule raises an alert for a person to look at. It never stops a transfer: put one on hold from its alert.")}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        {rules.filter((r) => RULES[r.key]).map((r) => {
          const def = RULES[r.key]!
          return (
            <Panel key={r.key} title={t(def.title)} aside={<Switch aria-label={t(def.title)} checked={r.enabled} disabled={!editable || busy} onCheckedChange={(v) => { edit(r.key, (x) => ({ ...x, enabled: v })); void save(r.key, { ...r, enabled: v }) }} />}>
              <p className="text-sm text-muted-foreground">{t(def.about)}</p>
              <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void save(r.key, r) }}>
                {def.fields.map(([field, label]) => (
                  <div key={field} className="min-w-24 flex-1 space-y-1.5">
                    <Label htmlFor={`${r.key}-${field}`}>{t(label)}</Label>
                    <Input id={`${r.key}-${field}`} className="h-10" inputMode={field === "currency" ? "text" : "numeric"} maxLength={field === "currency" ? 3 : 12} disabled={!editable} value={String(r.params[field] ?? "")} onChange={(e) => edit(r.key, (x) => ({ ...x, params: { ...x.params, [field]: e.target.value } }))} />
                  </div>
                ))}
                {editable ? <Button type="submit" variant="outline" className="h-10" disabled={busy}>{t("Save")}</Button> : null}
              </form>
              {said(r.key)}
            </Panel>
          )
        })}
      </div>
      {available ? (
        <Panel title={t("Second reviewer for identity")} aside={<Switch aria-label={t("Second reviewer for identity")} checked={second} disabled={!editable || busy} onCheckedChange={(v) => { setSecond(v); void save("second", { secondReview: v }) }} />}>
          <p className="text-sm text-muted-foreground">{t("When on, two different people must approve a document. A rejection still needs one. Turn it on only when at least two people can review.")}</p>
          {said("second")}
        </Panel>
      ) : null}
    </div>
  )
}
