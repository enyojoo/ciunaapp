import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { Sheet } from "@/components/ui/sheet"
import { PrimaryButton } from "@/components/primary-button"
import { RecipientFormFields } from "@/components/recipient/recipient-form-fields"
import { useToast } from "@/components/toast-provider"
import { fetchWithAuth } from "@/lib/api"
import {
  EMPTY_RECIPIENT_FORM,
  isRecipientFormValid,
  recipientFormToApiBody,
  type RecipientFormData,
} from "@/lib/recipient-form-data"
import type { CurrencyRow, RecipientRow } from "@/lib/types"

export function AddRecipientSheet({
  open,
  receiveCurrency,
  currencies,
  onClose,
  onCreated,
}: {
  open: boolean
  receiveCurrency: string
  currencies: CurrencyRow[]
  onClose: () => void
  onCreated: (recipient: RecipientRow) => void
}) {
  const { t } = useTranslation("app")
  const { showError, showSuccess } = useToast()
  const [form, setForm] = useState<RecipientFormData>(EMPTY_RECIPIENT_FORM)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setForm({ ...EMPTY_RECIPIENT_FORM, currency: receiveCurrency })
    setSubmitting(false)
  }, [open, receiveCurrency])

  const valid = isRecipientFormValid(form, submitting)

  const submit = async () => {
    if (!valid) return
    setSubmitting(true)
    try {
      const res = await fetchWithAuth("/api/recipients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(recipientFormToApiBody(form)),
      })
      const body = (await res.json().catch(() => ({}))) as { recipient?: RecipientRow; error?: string }
      if (!res.ok || !body.recipient) {
        showError(body.error || t("send.failedAddRecipient"))
        return
      }
      showSuccess(t("recipients.addRecipient"))
      onCreated(body.recipient)
      onClose()
    } catch {
      showError(t("send.failedAddRecipient"))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Sheet
      open={open}
      title={t("send.addNewRecipientTitle")}
      onClose={onClose}
      size="tall"
      wide
      footer={<PrimaryButton label={t("send.addRecipientBtn", { defaultValue: "Add recipient" })} onPress={() => void submit()} busy={submitting} disabled={!valid} />}
    >
      <RecipientFormFields
        form={form}
        onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
        currencies={currencies}
        currencyLocked
        submitting={submitting}
      />
    </Sheet>
  )
}
