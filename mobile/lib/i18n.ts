import i18n from "i18next"
import { initReactI18next } from "react-i18next"
import * as Localization from "expo-localization"
import { pickSupportedLanguage } from "@ciuna/shared"
import { AppState } from "react-native"
import AsyncStorage from "@react-native-async-storage/async-storage"

import enCommon from "@ciuna/shared/locales/en/common.json"
import enApp from "@ciuna/shared/locales/en/app.json"

export const SUPPORTED_LOCALES = ["en", "ru", "fr", "es", "zh", "pt"] as const
export type AppLocale = (typeof SUPPORTED_LOCALES)[number]

const STORAGE_KEY = "ciuna_locale"

type NsBundle = { common: object; app: object }

function nsFromModule(mod: { default?: object } | object): object {
  if (mod && typeof mod === "object" && "default" in mod && (mod as { default?: object }).default) {
    return (mod as { default: object }).default
  }
  return mod as object
}

const localeLoaders: Record<AppLocale, () => Promise<NsBundle>> = {
  en: async () => ({ common: enCommon, app: enApp }),
  ru: async () => {
    const [common, app] = await Promise.all([
      import("@ciuna/shared/locales/ru/common.json"),
      import("@ciuna/shared/locales/ru/app.json"),
    ])
    return { common: nsFromModule(common), app: nsFromModule(app) }
  },
  fr: async () => {
    const [common, app] = await Promise.all([
      import("@ciuna/shared/locales/fr/common.json"),
      import("@ciuna/shared/locales/fr/app.json"),
    ])
    return { common: nsFromModule(common), app: nsFromModule(app) }
  },
  es: async () => {
    const [common, app] = await Promise.all([
      import("@ciuna/shared/locales/es/common.json"),
      import("@ciuna/shared/locales/es/app.json"),
    ])
    return { common: nsFromModule(common), app: nsFromModule(app) }
  },
  zh: async () => {
    const [common, app] = await Promise.all([
      import("@ciuna/shared/locales/zh/common.json"),
      import("@ciuna/shared/locales/zh/app.json"),
    ])
    return { common: nsFromModule(common), app: nsFromModule(app) }
  },
  pt: async () => {
    const [common, app] = await Promise.all([
      import("@ciuna/shared/locales/pt/common.json"),
      import("@ciuna/shared/locales/pt/app.json"),
    ])
    return { common: nsFromModule(common), app: nsFromModule(app) }
  },
}

const loading = new Map<string, Promise<void>>()

/** Loads a language pack once, then adds it to i18n. English is already in the first bundle. */
export async function loadLocale(lng: AppLocale): Promise<void> {
  if (i18n.hasResourceBundle(lng, "app") && i18n.hasResourceBundle(lng, "common")) return
  const existing = loading.get(lng)
  if (existing) return existing
  const pending = localeLoaders[lng]().then((bundle) => {
    i18n.addResourceBundle(lng, "common", bundle.common, true, true)
    i18n.addResourceBundle(lng, "app", bundle.app, true, true)
  })
  loading.set(lng, pending)
  try {
    await pending
  } finally {
    loading.delete(lng)
  }
}

/**
 * The first of the device's preferred languages that the app supports (a German-then-Chinese phone gets Chinese, not
 * English). Regional and script variants map to their language (zh-Hans-CN and zh-Hant both give zh, pt-BR and pt-PT give pt).
 */
export function deviceLocale(): AppLocale {
  return pickSupportedLanguage(Localization.getLocales(), SUPPORTED_LOCALES, "en")
}

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources: { en: { common: enCommon, app: enApp } } as never,
    fallbackLng: "en",
    supportedLngs: [...SUPPORTED_LOCALES],
    ns: ["common", "app"],
    defaultNS: "common",
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
    lng: "en",
    partialBundledLanguages: true,
    initImmediate: false,
    showSupportNotice: false,
  })
  const device = deviceLocale()
  if (device !== "en") {
    void loadLocale(device).then(() => i18n.changeLanguage(device))
  }
}

/**
 * Applies an explicit choice (picked in the app, or saved on the account) if there is one. Otherwise the app follows the
 * device language, including when the device language changes while the app is closed or in the background.
 */
export async function hydrateLocale(): Promise<void> {
  const stored = await AsyncStorage.getItem(STORAGE_KEY)
  if (stored && (SUPPORTED_LOCALES as readonly string[]).includes(stored)) {
    await loadLocale(stored as AppLocale)
    await i18n.changeLanguage(stored)
    return
  }
  await followDeviceLocale()
}

/** With no explicit choice, switch to the device language if it differs from the one showing. */
async function followDeviceLocale(): Promise<void> {
  const stored = await AsyncStorage.getItem(STORAGE_KEY)
  if (stored) return
  const device = deviceLocale()
  await loadLocale(device)
  if ((i18n.language || "").split("-")[0] !== device) await i18n.changeLanguage(device)
}

let watchingAppState = false
/** Re-check the device language when the app returns to the foreground (the user may have changed it in Settings). */
function watchDeviceLocale() {
  if (watchingAppState) return
  watchingAppState = true
  AppState.addEventListener("change", (next) => {
    if (next === "active") void followDeviceLocale()
  })
}

export async function setAppLocale(lng: AppLocale): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, lng)
  await loadLocale(lng)
  await i18n.changeLanguage(lng)
}

watchDeviceLocale()

export default i18n
