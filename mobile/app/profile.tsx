import { useEffect, useState } from "react"
import { DEFAULT_REGION, formatPhone } from "@ciuna/shared"
import { useNavigation, useRouter } from "expo-router"
import * as ImagePicker from "expo-image-picker"
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { Camera, Image as ImageIcon, Trash2 } from "@/components/ui/line-icons"
import { Icon } from "@/components/ui/icon"
import { Avatar } from "@/components/avatar"
import { Field } from "@/components/field"
import { GroupCard } from "@/components/row"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { PrimaryButton } from "@/components/primary-button"
import { ScreenScroll } from "@/components/screen"
import { SheetPicker } from "@/components/sheet-picker"
import { useToast } from "@/components/toast-provider"
import { useAuth } from "@/lib/auth-context"
import { ChangeEmailSheet, PendingEmailBanner, useEmailChange } from "@/components/email-change"
import { useSavedAddresses } from "@/lib/addresses"
import { removeProfileAvatar, uploadProfileAvatar } from "@/lib/profile-avatar-upload"
import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui"
import { ListGroup, ListRow } from "@/components/ui/list-row"
import { StickyActionBar } from "@/components/ui/sticky-action-bar"
import { colors, radius, type as typeSize, ui } from "@/lib/theme"

export default function ProfileScreen() {
  const { t } = useTranslation("app")
  const router = useRouter()
  const navigation = useNavigation()
  const [leaveAction, setLeaveAction] = useState<unknown>(null)
  const { profile, refreshProfile } = useAuth()
  const { showError, showSuccess } = useToast()
  const emailChange = useEmailChange()
  const savedAddresses = useSavedAddresses()
  const [emailOpen, setEmailOpen] = useState(false)

  const [saving, setSaving] = useState(false)
  // The profile opens as a read-only preview; Edit switches to the form, with Save and Cancel.
  const [editing, setEditing] = useState(false)
  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  const [phone, setPhone] = useState("")
  const [avatarUploading, setAvatarUploading] = useState(false)
  const [avatarRemoving, setAvatarRemoving] = useState(false)
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false)
  const hasPhoto = Boolean(profile?.avatar_url)

  useEffect(() => {
    setFirstName(profile?.first_name || "")
    setLastName(profile?.last_name || "")
    setPhone(profile?.phone || "")
  }, [profile])

  const name = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || t("profile.notSet")

  const dirty = firstName.trim() !== (profile?.first_name || "") || lastName.trim() !== (profile?.last_name || "") || phone.trim() !== (profile?.phone || "")
  // Leaving with unsaved edits asks first, so a stray back never loses them.
  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- beforeRemove is not in expo-router's typed event map
    return (navigation as any).addListener("beforeRemove", (e: { preventDefault: () => void; data: { action: unknown } }) => {
      if (!dirty || saving) return
      e.preventDefault()
      setLeaveAction(e.data.action)
    })
  }, [navigation, dirty, saving])
  const resetForm = () => {
    setFirstName(profile?.first_name || "")
    setLastName(profile?.last_name || "")
    setPhone(profile?.phone || "")
    setEditing(false)
  }
  const cancelEdit = () => {
    if (dirty) setConfirm("cancel")
    else resetForm()
  }
  const phoneOk = !phone.trim() || /^\+?[0-9 ()\-]{7,20}$/.test(phone.trim())
  const save = async () => {
    if (!profile?.id || !phoneOk) return
    setSaving(true)
    const { error } = await supabase
      .from("users")
      .update({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone: phone.trim(),
      })
      .eq("id", profile.id)
    setSaving(false)
    if (error) {
      showError(t("errors.generic", { defaultValue: "Something went wrong. Please try again." }))
      return
    }
    await refreshProfile()
    setEditing(false)
    showSuccess(t("profile.saved", { defaultValue: "Profile saved" }))
  }

  const uploadAvatar = async (asset: ImagePicker.ImagePickerAsset) => {
    setAvatarUploading(true)
    try {
      const result = await uploadProfileAvatar({
        uri: asset.uri,
        name: asset.fileName,
        mimeType: asset.mimeType,
      })
      if ("error" in result) {
        showError(result.error)
        return
      }
      await refreshProfile()
    } catch {
      showError(t("errors.generic", { defaultValue: "Something went wrong. Please try again." }))
    } finally {
      setAvatarUploading(false)
    }
  }

  const pickAvatar = async (fromCamera: boolean) => {
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!perm.granted) return
    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.8, allowsEditing: true, aspect: [1, 1] })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality: 0.8,
          allowsEditing: true,
          aspect: [1, 1],
        })
    if (result.canceled) return
    const asset = result.assets[0]
    if (asset) void uploadAvatar(asset)
  }

  type PhotoAction = { id: "camera" | "library" | "remove"; label: string; icon: typeof Camera; destructive?: boolean }
  const photoActions: PhotoAction[] = [
    { id: "camera", label: t("profile.takePhoto", { defaultValue: "Take Photo" }), icon: Camera },
    { id: "library", label: t("profile.chooseFromLibrary", { defaultValue: "Choose from Library" }), icon: ImageIcon },
    ...(hasPhoto
      ? [{ id: "remove" as const, label: t("profile.removePhoto", { defaultValue: "Remove photo" }), icon: Trash2, destructive: true }]
      : []),
  ]

  const handlePhotoAction = (action: PhotoAction) => {
    if (action.id === "camera") void pickAvatar(true)
    else if (action.id === "library") void pickAvatar(false)
    else confirmRemoveAvatar()
  }

  const removeAvatar = async () => {
    setAvatarRemoving(true)
    try {
      const result = await removeProfileAvatar()
      if ("error" in result) {
        showError(result.error)
        return
      }
      await refreshProfile()
    } catch {
      showError(t("errors.generic", { defaultValue: "Something went wrong. Please try again." }))
    } finally {
      setAvatarRemoving(false)
    }
  }

  const [confirm, setConfirm] = useState<"photo" | "delete" | "cancel" | null>(null)
  const confirmRemoveAvatar = () => setConfirm("photo")

  return (
    <View style={{ flex: 1 }}>
    <ScreenScroll edges={["left", "right"]} keyboard contentStyle={{ paddingBottom: 112 }}>
      <View style={styles.identity}>
        <View style={styles.avatarWrap}>
          <Pressable
            onPress={() => setPhotoSheetOpen(true)}
            disabled={!editing || avatarUploading || avatarRemoving}
            accessibilityRole="button"
            accessibilityLabel={t("profile.changePhoto", { defaultValue: "Change photo" })}
          >
            <Avatar name={name} size={88} uri={profile?.avatar_url} />
            {editing ? (
              <View style={styles.avatarBadge}>
                {avatarUploading || avatarRemoving ? (
                  <ActivityIndicator size="small" color={colors.onPrimary} />
                ) : (
                  <Icon name="camera" size={14} color={colors.onPrimary} strokeWidth={2.4} />
                )}
              </View>
            ) : null}
          </Pressable>
        </View>
        {editing ? (
          <View style={{ alignSelf: "center" }}>
            <Button size="sm" variant="ghost" fullWidth={false} label={t("profile.changePhoto", { defaultValue: "Change photo" })} onPress={() => setPhotoSheetOpen(true)} />
          </View>
        ) : (
          <>
            <Text style={styles.viewName}>{name}</Text>
            <View style={{ alignSelf: "center" }}>
              <Button size="sm" variant="secondary" fullWidth={false} label={t("profile.edit", { defaultValue: "Edit profile" })} onPress={() => setEditing(true)} />
            </View>
          </>
        )}
      </View>

      {!editing ? (
        <ListGroup>
          <ListRow title={t("profile.firstName")} value={profile?.first_name || t("profile.notSet")} chevron={false} />
          <ListRow title={t("profile.lastName")} value={profile?.last_name || t("profile.notSet")} chevron={false} />
          <ListRow
            title={t("profile.email")}
            value={profile?.email || t("profile.notSet")}
            chevron={emailChange.available}
            onPress={emailChange.available ? () => setEmailOpen(true) : undefined}
            accessibilityLabel={emailChange.available ? `${t("emailChange.title")}, ${profile?.email || ""}` : undefined}
          />
          <ListRow title={t("profile.phone")} value={profile?.phone || t("profile.notSet")} chevron={false} />
        </ListGroup>
      ) : null}

      {!editing && emailChange.pending ? (
        <View style={styles.pending}>
          <PendingEmailBanner email={emailChange.pending.newEmail} />
        </View>
      ) : null}

      {!editing && savedAddresses.available ? (
        <ListGroup>
          <ListRow title={t("addresses.title")} value={savedAddresses.addresses.length ? String(savedAddresses.addresses.length) : undefined} prefetch="/addresses" onPress={() => router.push("/addresses" as never)} />
        </ListGroup>
      ) : null}

      {editing ? (
      <View style={styles.form}>
        <Field label={t("profile.firstName")} value={firstName} onChangeText={setFirstName} editable={!saving} />
        <Field label={t("profile.lastName")} value={lastName} onChangeText={setLastName} editable={!saving} />
        <Field label={t("profile.email")} value={profile?.email || ""} editable={false} hint={emailChange.available ? t("emailChange.formHint") : t("profile.emailHint", { defaultValue: "We email receipts here. To change it, contact support." })} />
        <Field
          label={t("profile.phone")}
          value={phone}
          onChangeText={(v) => setPhone(formatPhone(v))}
          editable={!saving}
          keyboardType="phone-pad"
          placeholder={DEFAULT_REGION.phone.example}
          error={phoneOk ? undefined : t("profile.phoneInvalid", { defaultValue: "Enter a phone number with the country code, for example +7 900 000 00 00." })}
        />
      </View>
      ) : null}

      {/* Deleting the account is about this person's data, so it lives here, last and apart from everything else. */}
      {!editing ? (
      <View style={styles.dangerZone}>
        <Button label={t("profile.deleteAccount")} variant="dangerGhost" onPress={() => router.push("/delete-account" as never)} />
      </View>
      ) : null}

      <ChangeEmailSheet open={emailOpen} current={profile?.email || ""} onClose={() => setEmailOpen(false)} onStarted={emailChange.started} />
      <SheetPicker<PhotoAction>
        open={photoSheetOpen}
        title={t("profile.changePhoto", { defaultValue: "Change photo" })}
        items={photoActions}
        keyExtractor={(a) => a.id}
        labelExtractor={(a) => a.label}
        leadingExtractor={(action) => {
          const Icon = action.icon
          return <Icon size={18} color={action.destructive ? colors.danger : colors.text} strokeWidth={2} />
        }}
        onSelect={handlePhotoAction}
        onClose={() => setPhotoSheetOpen(false)}
      />
      <ConfirmDialog
        open={leaveAction !== null}
        title={t("profile.discardTitle", { defaultValue: "Discard changes?" })}
        description={t("profile.discardBody", { defaultValue: "Your edits have not been saved." })}
        confirmLabel={t("profile.discard", { defaultValue: "Discard" })}
        cancelLabel={t("profile.keepEditing", { defaultValue: "Keep editing" })}
        destructive
        onCancel={() => setLeaveAction(null)}
        onConfirm={() => {
          const a = leaveAction
          setLeaveAction(null)
          if (a) navigation.dispatch(a as never)
        }}
      />
      <ConfirmDialog
        open={confirm === "cancel"}
        title={t("profile.discardTitle", { defaultValue: "Discard changes?" })}
        description={t("profile.discardBody", { defaultValue: "Your edits have not been saved." })}
        confirmLabel={t("profile.discard", { defaultValue: "Discard" })}
        cancelLabel={t("profile.keepEditing", { defaultValue: "Keep editing" })}
        destructive
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null)
          resetForm()
        }}
      />
      <ConfirmDialog
        open={confirm === "photo"}
        title={t("profile.removePhoto", { defaultValue: "Remove photo" })}
        description={t("profile.removePhotoConfirm", { defaultValue: "Remove your profile photo?" })}
        confirmLabel={t("profile.removePhoto", { defaultValue: "Remove photo" })}
        cancelLabel={t("profile.cancel")}
        destructive
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null)
          void removeAvatar()
        }}
      />
    </ScreenScroll>
    {editing ? (
      <StickyActionBar>
        <View style={styles.actions}>
          <View style={styles.actionHalf}>
            <Button size="lg" variant="secondary" label={t("profile.cancel")} onPress={cancelEdit} disabled={saving} />
          </View>
          <View style={styles.actionHalf}>
            <Button size="lg" label={saving ? t("profile.saving") : t("profile.saveChanges", { defaultValue: "Save changes" })} onPress={() => void save()} busy={saving} disabled={!dirty || !phoneOk} />
          </View>
        </View>
      </StickyActionBar>
    ) : null}
    </View>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>
        {value}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  dangerZone: { marginTop: 24 },
  pending: { marginTop: -8, marginBottom: 24 },
  viewName: { fontSize: typeSize.headline, fontWeight: "700", color: colors.text },
  identity: { alignItems: "center", gap: 8, paddingTop: 8, marginBottom: 24 },
  avatarWrap: { position: "relative" },
  avatarBadge: {
    position: "absolute",
    bottom: -2,
    right: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.paper,
  },
  name: { fontSize: typeSize.headline, fontWeight: "700", color: colors.text },
  email: { fontSize: typeSize.meta, color: colors.muted },
  cardHead: { marginBottom: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardTitle: { fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  editBtn: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, paddingHorizontal: 4 },
  editBtnText: { fontSize: typeSize.meta, fontWeight: "600", color: colors.primary },
  form: { paddingVertical: 4, gap: 4 },
  hint: { marginTop: 6, fontSize: typeSize.caption, color: colors.muted },
  infoRow: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    paddingVertical: 12,
  },
  infoLabel: { fontSize: typeSize.meta, color: colors.muted },
  infoValue: { flexShrink: 1, marginLeft: 12, fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  actions: { flexDirection: "row", gap: 12, marginTop: 20 },
  actionHalf: { flex: 1 },
})
