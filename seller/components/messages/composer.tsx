"use client"
import * as React from "react"
import { Loader2, Send } from "@ciuna/ui-web"
import { Chip, Textarea, cn } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { insertQuick, MAX_BODY, QUICK_REPLY_KEYS } from "./format"

/** Quick replies over a Message field and a round send button. Sticky above the bottom nav on phones. Cmd/Ctrl+Enter sends; Enter adds a line. */
export function Composer({ busy, disabled, error, onSend }: { busy: boolean; disabled: boolean; error?: string | null; onSend: (body: string) => Promise<boolean> }) {
  const { t } = useT()
  const [draft, setDraft] = React.useState("")
  const ref = React.useRef<HTMLTextAreaElement>(null)
  const length = [...draft].length
  const empty = draft.trim().length === 0
  const over = length > MAX_BODY

  async function submit() {
    if (empty || over || busy || disabled) return
    if (await onSend(draft.trim())) setDraft("")
  }
  return (
    <div className="fixed inset-x-0 bottom-[calc(5.4rem+env(safe-area-inset-bottom))] z-30 bg-background px-4 pb-3 pt-2 shadow-[0_-1px_0_var(--hairline)] md:static md:z-auto md:p-0 md:shadow-none">
      <div className="mx-auto max-w-[1100px]">
        {!disabled ? (
          <div className="-mx-4 mb-2 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0" role="group" aria-label={t("messages.quick.label")}>
            {QUICK_REPLY_KEYS.map((k) => (
              <Chip key={k} className="shrink-0 whitespace-nowrap" onClick={() => { setDraft((d) => insertQuick(d, t(k))); ref.current?.focus() }}>{t(k)}</Chip>
            ))}
          </div>
        ) : null}
        {error ? <p role="alert" className="mb-2 text-sm font-medium text-destructive-text">{error}</p> : null}
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor="chat-draft" className="sr-only">{t("messages.composer.label")}</label>
            <Textarea
              id="chat-draft" ref={ref} rows={1} value={draft} disabled={disabled}
              placeholder={t(disabled ? "messages.composer.closed" : "messages.composer.label")}
              aria-invalid={over || undefined}
              className="max-h-40 min-h-12 resize-none [field-sizing:content]"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void submit() } }}
            />
            {length > MAX_BODY - 200 ? <p className={cn("mt-1 text-xs", over ? "font-semibold text-destructive-text" : "text-ink-2")}>{length}/{MAX_BODY}</p> : null}
          </div>
          <button type="button" aria-label={t("messages.send")} disabled={disabled || empty || over || busy} onClick={() => void submit()} className="inline-flex size-12 flex-none items-center justify-center rounded-full bg-primary text-primary-foreground shadow-raised outline-none transition-[transform] hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 enabled:active:scale-[0.97] disabled:opacity-50">
            {busy ? <Loader2 className="size-[18px] animate-spin" aria-hidden /> : <Send className="size-[18px]" aria-hidden />}
          </button>
        </div>
      </div>
    </div>
  )
}
