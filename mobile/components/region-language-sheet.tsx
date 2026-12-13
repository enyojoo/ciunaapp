import { useMemo, useState } from "react"
import { StyleSheet, TextInput, View } from "react-native"
import { useTranslation } from "react-i18next"
import { FlagIcon } from "@/components/flag-icon"
import { AppText } from "@/components/ui/app-text"
import { DesignIcon } from "@/components/ui/icon"
import { IconWell, ListGroup, ListRow } from "@/components/ui/list-row"
import { Sheet } from "@/components/ui/sheet"
import { useAuth } from "@/lib/auth-context"
import i18n, { setAppLocale, SUPPORTED_LOCALES, type AppLocale } from "@/lib/i18n"
import { supabase } from "@/lib/supabase"
import { colors, radius, space, textStyles } from "@/lib/theme"

/** Each language in its own name, with the English name beneath. No flags: a flag is a country, not a language. */
const LANGS: Record<AppLocale, { native: string; english: string; aliases: string }> = {
  en: { native: "English", english: "English", aliases: "inglés anglais английский 英语" },
  ru: { native: "Русский", english: "Russian", aliases: "russian russe ruso russo русский 俄语" },
  fr: { native: "Français", english: "French", aliases: "francais francés французский 法语" },
  es: { native: "Español", english: "Spanish", aliases: "espanol spanish espagnol испанский 西班牙语" },
  pt: { native: "Português", english: "Portuguese", aliases: "portugues portugais португальский 葡萄牙语" },
  zh: { native: "中文", english: "Chinese", aliases: "chinois chino китайский mandarin 汉语 中国" },
}

/** The regions live today. A new region pack adds a row here (the Region row then shows its flag and name). */
const REGIONS = [{ id: "RU", flag: "RU", name: "Russia" }] as const

function fold(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
}

export function currentLanguageName(): string {
  const cur = (i18n.language.split("-")[0] || "en") as AppLocale
  return LANGS[cur]?.native ?? "English"
}

/** The one place to change region and language after onboarding (`MobileAccount`). */
export function RegionLanguageRow() {
  const { t } = useTranslation("app")
  const { profile } = useAuth()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState("")
  const current = (i18n.language.split("-")[0] || "en") as AppLocale
  const region = REGIONS[0]

  const list = useMemo(() => {
    const n = fold(q.trim())
    return SUPPORTED_LOCALES.filter((l) => !n || fold(`${LANGS[l].native} ${LANGS[l].english} ${LANGS[l].aliases}`).includes(n))
  }, [q])

  const pick = async (l: AppLocale) => {
    await setAppLocale(l)
    if (profile?.id) await supabase.from("users").update({ preferred_language: l }).eq("id", profile.id)
    setOpen(false)
    setQ("")
  }

  return (
    <>
      <ListRow
        leading={<IconWell><DesignIcon name="globe" size={18} color={colors.text} /></IconWell>}
        title={t("account.regionLanguage", { defaultValue: "Region and language" })}
        value={`${region.name} · ${LANGS[current]?.native ?? "English"}`}
        onPress={() => setOpen(true)}
      />
      <Sheet open={open} title={t("account.regionLanguage", { defaultValue: "Region and language" })} onClose={() => { setOpen(false); setQ("") }} size="tall">
        <View style={styles.body}>
          <ListGroup title={t("account.region", { defaultValue: "Region" })}>
            {REGIONS.map((r) => (
              <ListRow key={r.id} title={r.name} leading={<FlagIcon code={r.flag} size={32} />} trailing={<DesignIcon name="check" size={18} color={colors.primaryText} />} chevron={false} />
            ))}
          </ListGroup>
          <AppText variant="caption" tone="muted" style={styles.head}>
            {t("account.language", { defaultValue: "Language" }).toUpperCase()}
          </AppText>
          <View style={styles.search}>
            <DesignIcon name="search" size={18} color={colors.muted} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder={t("account.searchLanguage", { defaultValue: "Search languages" })}
              placeholderTextColor={colors.subtle}
              style={styles.input}
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel={t("account.searchLanguage", { defaultValue: "Search languages" })}
            />
          </View>
          <ListGroup>
            {list.map((l) => (
              <ListRow
                key={l}
                title={LANGS[l].native}
                subtitle={LANGS[l].english}
                trailing={l === current ? <DesignIcon name="check" size={18} color={colors.primaryText} /> : undefined}
                chevron={false}
                onPress={() => void pick(l)}
              />
            ))}
          </ListGroup>
          {list.length === 0 ? (
            <AppText variant="meta" tone="muted" style={styles.none}>
              {t("account.noLanguage", { defaultValue: "No language matches that." })}
            </AppText>
          ) : null}
        </View>
      </Sheet>
    </>
  )
}

const styles = StyleSheet.create({
  body: { gap: space.md, paddingHorizontal: space.gutter, paddingBottom: space.lg },
  head: { paddingHorizontal: 4, letterSpacing: 0.5, marginTop: space.sm },
  search: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, borderRadius: radius.row, backgroundColor: colors.fill, paddingHorizontal: 12 },
  input: { flex: 1, ...textStyles.body, color: colors.text, paddingVertical: 10 },
  none: { textAlign: "center", paddingVertical: space.md },
})
