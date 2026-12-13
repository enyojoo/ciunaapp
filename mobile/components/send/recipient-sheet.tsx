import { useMemo, useState } from "react"
import { StyleSheet, View } from "react-native"
import { useTranslation } from "react-i18next"
import { RecipientAvatar } from "@/components/recipient-avatar"
import { Field } from "@/components/field"
import { AddRecipientSheet } from "@/components/send/add-recipient-sheet"
import { AppText } from "@/components/ui/app-text"
import { DesignIcon } from "@/components/ui/icon"
import { IconWell, ListGroup, ListRow } from "@/components/ui/list-row"
import { Sheet } from "@/components/ui/sheet"
import { maskAccount } from "@/lib/mask-account"
import type { CurrencyRow, RecipientRow } from "@/lib/types"
import { colors, space } from "@/lib/theme"

/** "Who gets it?" from the design: search, people for this currency first, and New recipient. Choosing closes the sheet. */
export function RecipientSheet({
  open,
  onClose,
  recipients,
  recipientId,
  receiveCurrency,
  currencies,
  onSelect,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  recipients: RecipientRow[]
  recipientId: string | null
  receiveCurrency: string
  currencies: CurrencyRow[]
  onSelect: (id: string) => void
  onCreated: (recipient: RecipientRow) => void
}) {
  const { t } = useTranslation("app")
  const [query, setQuery] = useState("")
  const [addOpen, setAddOpen] = useState(false)

  const list = useMemo(() => {
    const forCurrency = recipients.filter((r) => !r.currency || r.currency === receiveCurrency)
    const q = query.trim().toLowerCase()
    if (!q) return forCurrency
    return forCurrency.filter(
      (r) =>
        r.full_name.toLowerCase().includes(q) ||
        (r.account_number || "").toLowerCase().includes(q) ||
        (r.bank_name || "").toLowerCase().includes(q),
    )
  }, [recipients, receiveCurrency, query])

  const choose = (id: string) => {
    onSelect(id)
    setQuery("")
    onClose()
  }

  return (
    <>
      <Sheet open={open && !addOpen} onClose={onClose} title={t("send.whoGetsIt", { defaultValue: "Who gets it?" })} size="tall">
        <View style={styles.body}>
          <Field
            value={query}
            onChangeText={setQuery}
            placeholder={t("send.searchRecipients", { defaultValue: "Search name or card" })}
            leading={<DesignIcon name="search" size={18} color={colors.muted} />}
            autoCorrect={false}
            autoCapitalize="none"
          />
          <ListGroup>
            <ListRow
              leading={
                <IconWell size={40} tone="neutral">
                  <DesignIcon name="plus" size={22} color={colors.text} />
                </IconWell>
              }
              title={t("send.addNewRecipient", { defaultValue: "New recipient" })}
              onPress={() => setAddOpen(true)}
              chevron={false}
            />
            {list.map((r) => (
              <ListRow
                key={r.id}
                leading={
                  <RecipientAvatar
                    name={r.full_name}
                    currencyCode={r.currency || receiveCurrency}
                    size={40}
                  />
                }
                title={r.full_name}
                subtitle={[r.bank_name, maskAccount(r.account_number)].filter(Boolean).join(" · ")}
                trailing={r.id === recipientId ? <DesignIcon name="check" size={20} color={colors.primaryText} /> : undefined}
                onPress={() => choose(r.id)}
                chevron={false}
              />
            ))}
          </ListGroup>
          {list.length === 0 ? (
            <AppText variant="meta" tone="muted" style={styles.empty}>
              {query
                ? t("send.noRecipientsSearch", { term: query })
                : t("send.noRecipientsCurrency", { currency: receiveCurrency })}
            </AppText>
          ) : null}
        </View>
      </Sheet>
      <AddRecipientSheet
        open={addOpen}
        receiveCurrency={receiveCurrency}
        currencies={currencies}
        onClose={() => setAddOpen(false)}
        onCreated={(rec) => {
          setAddOpen(false)
          onCreated(rec)
          choose(rec.id)
        }}
      />
    </>
  )
}

const styles = StyleSheet.create({
  body: { gap: space.lg, paddingBottom: space.sm },
  empty: { textAlign: "center" },
})
