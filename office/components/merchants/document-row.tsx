"use client"

import { ExternalLink, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { MerchantStatusBadge } from "./merchant-status-badge"
import { formatDate, formatDateTime } from "./merchant-lib"
import { t } from "@/lib/i18n"

export interface MerchantDocument {
  id: string
  kind: string
  file_name?: string | null
  status: string
  expires_at?: string | null
  reviewed_at?: string | null
  reason?: string | null
  created_at: string
  url?: string | null
}

export function DocumentRow({
  doc, label, canReview, busy, onApprove, onReject,
}: {
  doc: MerchantDocument
  label?: string
  canReview: boolean
  busy?: boolean
  onApprove: () => void
  onReject: () => void
}) {
  const expired = doc.expires_at && new Date(doc.expires_at).getTime() < Date.now()
  return (
    <div className="flex flex-wrap items-start gap-3 py-3">
      <FileText className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0 flex-1 basis-48">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">{label || doc.kind}</span>
          <MerchantStatusBadge status={doc.status} />
          {expired && <span className="inline-flex items-center rounded-full bg-destructive-surface px-2 py-0.5 text-xs font-medium text-destructive-text">{t("Expired##status")}</span>}
        </div>
        <p className="min-w-0 break-words text-xs text-muted-foreground" title={doc.file_name || undefined}>
          {doc.file_name || t("File")} {"•"} {t("uploaded {date}", { date: formatDateTime(doc.created_at) })}
          {doc.expires_at ? ` • ${t("expires {date}", { date: formatDate(doc.expires_at) })}` : ""}
        </p>
        {doc.reason && <p className="mt-1 text-xs text-muted-foreground">{t("Reason: {reason}", { reason: doc.reason })}</p>}
        {doc.reviewed_at && <p className="text-xs text-muted-foreground">{t("Reviewed {date}", { date: formatDateTime(doc.reviewed_at) })}</p>}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {doc.url && (
          <Button asChild variant="outline" className="h-10">
            <a href={doc.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-1 h-3.5 w-3.5" aria-hidden />{t("Open")}</a>
          </Button>
        )}
        {canReview && doc.status !== "approved" && (
          <Button variant="outline" className="h-10" disabled={busy} onClick={onApprove}>{t("Approve")}</Button>
        )}
        {canReview && doc.status !== "rejected" && (
          <Button variant="outline" className="h-10" disabled={busy} onClick={onReject}>{t("Reject")}</Button>
        )}
      </div>
    </div>
  )
}
