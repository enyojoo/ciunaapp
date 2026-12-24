"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { t } from "@/lib/i18n"

/** The six-digit code from an authenticator. One field, so password managers and paste work. */
export function CodeForm({ submitLabel, error, busy, destructive, onSubmit }: { submitLabel: string; error?: string | null; busy?: boolean; destructive?: boolean; onSubmit: (code: string) => void }) {
  const [code, setCode] = useState("")
  return (
    <form noValidate className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (code.length === 6) onSubmit(code) }}>
      <div className="space-y-1.5">
        <Label htmlFor="two-step-code">{t("Code from your authenticator app")}</Label>
        <Input
          id="two-step-code"
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          aria-invalid={error ? true : undefined}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          className="h-12 text-center text-2xl font-bold tracking-[.4em] tabular-nums"
        />
        {error ? <p className="text-sm text-destructive-text" role="alert">{error}</p> : null}
      </div>
      <Button type="submit" size="lg" variant={destructive ? "destructive" : "default"} className="w-full" disabled={busy || code.length !== 6}>
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {submitLabel}
      </Button>
    </form>
  )
}
