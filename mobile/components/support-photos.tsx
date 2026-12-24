import { useCallback, useEffect, useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { Image } from "expo-image"
import * as ImagePicker from "expo-image-picker"
import { useTranslation } from "react-i18next"
import { Icon } from "@/components/ui/icon"
import { Button } from "@/components/ui/button"
import { ApiError, authJson } from "@/lib/social-api"
import { arrayBufferToBase64, readImageBytes } from "@/lib/profile-avatar-upload"
import { colors, radius, type as typeSize } from "@/lib/theme"

export const MAX_PHOTOS = 3
type Photo = { id: string; uri: string }

/** Photos for one support message: pick, upload at once, remove; `ids` go with the message. Hidden until the server has photos switched on. */
export function useSupportPhotos(endpoint = "/api/support/attachments") {
  const { t } = useTranslation("app")
  const [enabled, setEnabled] = useState(false)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    authJson<{ enabled?: boolean }>(endpoint)
      .then((r) => live && setEnabled(Boolean(r.enabled)))
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [endpoint])

  const add = useCallback(async () => {
    if (uploading || photos.length >= MAX_PHOTOS) return
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!perm.granted) return
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7, allowsMultipleSelection: false })
    const asset = result.canceled ? null : result.assets[0]
    if (!asset) return
    setUploading(true)
    setError(null)
    try {
      const mime = asset.mimeType === "image/png" || asset.mimeType === "image/webp" ? asset.mimeType : "image/jpeg"
      const imageBase64 = arrayBufferToBase64(await readImageBytes(asset.uri))
      const res = await authJson<{ id: string }>(endpoint, { method: "POST", body: { imageBase64, mimeType: mime } })
      setPhotos((p) => [...p, { id: res.id, uri: asset.uri }])
    } catch (e) {
      const code = e instanceof ApiError ? e.code : ""
      setError(
        code === "ATTACHMENT_TOO_LARGE"
          ? t("support.photos.tooLarge", { defaultValue: "That photo is too large. Choose one under 8 MB." })
          : t("support.photos.failed", { defaultValue: "The photo did not upload. Try again." }),
      )
    } finally {
      setUploading(false)
    }
  }, [uploading, photos.length, t, endpoint])

  return {
    enabled,
    photos,
    uploading,
    error,
    ids: photos.map((p) => p.id),
    add,
    remove: (id: string) => setPhotos((p) => p.filter((x) => x.id !== id)),
    reset: () => setPhotos([]),
  }
}

/** Add photos button and the thumbnails already added. */
export function PhotoStrip({ state }: { state: ReturnType<typeof useSupportPhotos> }) {
  const { t } = useTranslation("app")
  if (!state.enabled) return null
  return (
    <View style={styles.wrap}>
      {state.photos.length > 0 ? (
        <View style={styles.row}>
          {state.photos.map((p) => (
            <View key={p.id} style={styles.thumbWrap}>
              <Image source={{ uri: p.uri }} style={styles.thumb} contentFit="cover" />
              <Pressable onPress={() => state.remove(p.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("support.photos.remove", { defaultValue: "Remove photo" })} style={styles.x}>
                <Icon name="close" size={12} color={colors.onPrimary} strokeWidth={3} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      {state.photos.length < MAX_PHOTOS ? (
        <Button
          size="sm"
          variant="secondary"
          fullWidth={false}
          busy={state.uploading}
          leading={<Icon name="camera" size={16} color={colors.text} />}
          label={t("support.photos.add", { defaultValue: "Add photos" })}
          onPress={() => void state.add()}
        />
      ) : null}
      {state.error ? <Text style={styles.error} accessibilityRole="alert">{state.error}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 10, marginBottom: 12, alignItems: "flex-start" },
  row: { flexDirection: "row", gap: 10 },
  thumbWrap: { width: 64, height: 64 },
  thumb: { width: 64, height: 64, borderRadius: radius.row, backgroundColor: colors.paper },
  x: { position: "absolute", top: -6, right: -6, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.text, alignItems: "center", justifyContent: "center" },
  error: { fontSize: typeSize.caption, color: colors.danger },
})
