"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { REJECTION_TEMPLATES } from "./merchant-lib"
import { t } from "@/lib/i18n"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  confirmLabel: string
  destructive?: boolean
  minLength?: number
  templates?: string[] | false
  busy?: boolean
  error?: string | null
  onConfirm: (reason: string) => void
}

/** Reason dialog. The reason is shown to the merchant verbatim, so templates are quick-fill chips. */
export function DecisionDialog({
  open, onOpenChange, title, description, confirmLabel, destructive, minLength = 5, templates, busy, error, onConfirm,
}: Props) {
  const [reason, setReason] = useState("")
  useEffect(() => { if (open) setReason("") }, [open])
  const chips = templates === false ? [] : templates || REJECTION_TEMPLATES
  const valid = reason.trim().length >= minLength
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description || t("The merchant sees this reason exactly as written.")}</DialogDescription>
        </DialogHeader>
        {chips.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {/* chips are the English text that gets saved and sent, so they are not translated */}
            {chips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setReason(chip)}
                aria-pressed={reason === chip}
                className={cn("rounded-full border px-3 py-1 text-left text-xs hover:bg-accent hover:text-accent-foreground", reason === chip ? "border-primary bg-primary-tint text-primary-text" : "text-muted-foreground")}
              >
                {chip}
              </button>
            ))}
          </div>
        )}
        <label htmlFor="decision-reason" className="text-sm font-medium text-foreground">{t("Reason")}</label>
        <Textarea
          id="decision-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={4}
          maxLength={1000}
          placeholder={t("Reason")}
          autoFocus
          onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && valid && !busy) onConfirm(reason.trim()) }}
        />
        {error && <p className="text-sm text-destructive-text" role="alert">{error}</p>}
        <DialogFooter>
          <Button variant="outline" className="h-10" onClick={() => onOpenChange(false)} disabled={busy}>{t("Cancel")}</Button>
          <Button
            variant={destructive ? "destructive" : "default"}
            className={destructive ? "h-10" : "h-10 bg-primary text-primary-foreground"}
            disabled={!valid || busy}
            onClick={() => onConfirm(reason.trim())}
          >
            {busy ? t("Saving...") : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
