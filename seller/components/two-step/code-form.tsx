"use client"
import * as React from "react"
import { Button, Field, Input } from "@ciuna/ui-web"

/** The six-digit code from an authenticator or an email. One field, so password managers and paste work. */
export function CodeForm({ label, submitLabel, error, busy, onSubmit }: { label: string; submitLabel: string; error?: string | null; busy?: boolean; onSubmit: (code: string) => void }) {
  const [code, setCode] = React.useState("")
  return (
    <form noValidate className="space-y-3.5" onSubmit={(e) => { e.preventDefault(); if (code.length === 6) onSubmit(code) }}>
      <Field label={label} error={error}>
        <Input autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className="text-center text-2xl font-bold tracking-[.4em] tabular-nums" />
      </Field>
      <Button type="submit" size="lg" className="w-full" busy={busy} disabled={code.length !== 6}>{submitLabel}</Button>
    </form>
  )
}
