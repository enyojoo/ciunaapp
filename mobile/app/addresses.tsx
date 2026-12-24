import { useState } from "react"
import { formatPhone } from "@ciuna/shared"
import { StyleSheet, Switch, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { EmptyState } from "@/components/empty-state"
import { Field } from "@/components/field"
import { LoadError } from "@/components/load-error"
import { ScreenScroll } from "@/components/screen"
import { useToast } from "@/components/toast-provider"
import { Badge, Button, Icon, IconWell, ListGroup, ListRow, Sheet, Skeleton } from "@/components/ui"
import { addressDetail, removeAddress, saveAddress, useSavedAddresses, type AddressDraft, type SavedAddress } from "@/lib/addresses"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { NARROW_COLUMN } from "@/lib/layout-metrics"
import { colors, radius, space, type as typeSize } from "@/lib/theme"

const EMPTY: AddressDraft = { label: "", recipientName: "", addressLine: "", phone: "", city: "", district: "", note: "", isDefault: false }
const toDraft = (a: SavedAddress): AddressDraft => ({
  label: a.label || "",
  recipientName: a.recipientName || "",
  addressLine: a.addressLine,
  phone: a.phone,
  city: a.city || "",
  district: a.district || "",
  note: a.note || "",
  isDefault: a.isDefault,
})

/** Saved delivery addresses: add, edit, delete, choose the default. Checkout offers them above the address field. */
export default function AddressesScreen() {
  const { t } = useTranslation("app")
  const { showError, showSuccess } = useToast()
  const { addresses, max, available, loading, error, revalidate } = useSavedAddresses()
  useFocusRevalidate(revalidate)
  /** `id` empty while adding. */
  const [editing, setEditing] = useState<{ id: string; draft: AddressDraft } | null>(null)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const draft = editing?.draft ?? EMPTY
  const set = (patch: Partial<AddressDraft>) => setEditing((e) => (e ? { ...e, draft: { ...e.draft, ...patch } } : e))
  const lineOk = draft.addressLine.trim().length >= 5
  const phoneOk = draft.phone.trim().length >= 5
  const open = (a?: SavedAddress) => {
    setTried(false)
    setEditing(a ? { id: a.id, draft: toDraft(a) } : { id: "", draft: EMPTY })
  }
  const fail = (e: unknown) => showError(t(`addresses.errors.${(e as { code?: string }).code}`, { defaultValue: t("addresses.errors.generic") }))

  const save = async () => {
    if (!editing) return
    setTried(true)
    if (!lineOk || !phoneOk) return
    setBusy(true)
    try {
      await saveAddress(editing.draft, editing.id || undefined)
      await revalidate()
      setEditing(null)
      showSuccess(t("addresses.savedToast"))
    } catch (e) {
      fail(e)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!editing?.id) return
    setBusy(true)
    try {
      await removeAddress(editing.id)
      await revalidate()
      setEditing(null)
      showSuccess(t("addresses.deletedToast"))
    } catch (e) {
      fail(e)
    } finally {
      setBusy(false)
      setConfirmDelete(false)
    }
  }

  return (
    <ScreenScroll edges={["left", "right", "bottom"]} contentStyle={NARROW_COLUMN}>
      {!available && loading ? (
        <View style={styles.skeletons}>
          <Skeleton width="100%" height={76} rounded={radius.card} />
          <Skeleton width="100%" height={76} rounded={radius.card} />
        </View>
      ) : !available ? (
        error ? <LoadError onRetry={() => void revalidate()} /> : <EmptyState glyph="pin" title={t("addresses.empty")} />
      ) : (
        <>
          {addresses.length === 0 ? (
            <EmptyState glyph="pin" title={t("addresses.empty")} body={t("addresses.emptyBody")} />
          ) : (
            <ListGroup>
              {addresses.map((a) => (
                <ListRow
                  key={a.id}
                  leading={
                    <IconWell>
                      <Icon name="home" size={18} color={colors.neutralText} />
                    </IconWell>
                  }
                  title={a.label || a.addressLine}
                  subtitle={[a.label ? a.addressLine : "", addressDetail(a)].filter(Boolean).join(" · ")}
                  trailing={a.isDefault ? <Badge label={t("addresses.default")} tone="neutral" /> : undefined}
                  onPress={() => open(a)}
                />
              ))}
            </ListGroup>
          )}
          {addresses.length < max ? <Button size="lg" label={t("addresses.add")} onPress={() => open()} /> : <Text style={styles.note}>{t("addresses.errors.TOO_MANY_ADDRESSES")}</Text>}
        </>
      )}

      <Sheet
        open={Boolean(editing)}
        title={editing?.id ? t("addresses.edit") : t("addresses.add")}
        onClose={() => setEditing(null)}
        size="tall"
        footer={
          <View style={styles.footer}>
            <Button size="lg" label={t("addresses.save")} busy={busy && !confirmDelete} onPress={() => void save()} />
            {editing?.id ? <Button variant="dangerGhost" label={t("addresses.delete")} disabled={busy} onPress={() => setConfirmDelete(true)} /> : null}
          </View>
        }
      >
        <Field label={t("addresses.label")} placeholder={t("addresses.labelHint")} value={draft.label} onChangeText={(v) => set({ label: v })} maxLength={40} />
        <Field label={t("addresses.addressLine")} value={draft.addressLine} onChangeText={(v) => set({ addressLine: v })} autoComplete="street-address" multiline maxLength={2000} error={tried && !lineOk ? t("addresses.errors.ADDRESS_REQUIRED") : undefined} />
        <Field label={t("addresses.city")} value={draft.city} onChangeText={(v) => set({ city: v })} maxLength={80} />
        <Field label={t("addresses.district")} value={draft.district} onChangeText={(v) => set({ district: v })} maxLength={80} />
        <Field label={t("addresses.recipientName")} value={draft.recipientName} onChangeText={(v) => set({ recipientName: v })} autoComplete="name" maxLength={120} />
        <Field label={t("addresses.phone")} value={draft.phone} onChangeText={(v) => set({ phone: formatPhone(v) })} keyboardType="phone-pad" autoComplete="tel" maxLength={32} error={tried && !phoneOk ? t("addresses.errors.PHONE_REQUIRED") : undefined} />
        <Field label={t("addresses.note")} value={draft.note} onChangeText={(v) => set({ note: v })} multiline maxLength={300} />
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>{t("addresses.makeDefault")}</Text>
          <Switch
            value={draft.isDefault}
            onValueChange={(v) => set({ isDefault: v })}
            trackColor={{ true: colors.primary, false: colors.inputEdge }}
            thumbColor={colors.surface}
            {...({ activeThumbColor: colors.surface } as object)}
            accessibilityLabel={t("addresses.makeDefault")}
          />
        </View>
        <ConfirmDialog
          open={confirmDelete}
          title={t("addresses.deleteTitle")}
          description={draft.addressLine}
          confirmLabel={t("addresses.delete")}
          cancelLabel={t("addresses.cancel")}
          destructive
          busy={busy}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => void remove()}
        />
      </Sheet>
    </ScreenScroll>
  )
}

const styles = StyleSheet.create({
  skeletons: { gap: space.md },
  footer: { gap: space.sm },
  note: { fontSize: typeSize.meta, color: colors.muted, textAlign: "center" },
  switchRow: { minHeight: space.tap, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md },
  switchLabel: { flex: 1, fontSize: typeSize.body, fontWeight: "600", color: colors.text },
})
