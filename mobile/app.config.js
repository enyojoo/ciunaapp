/** @type {import('expo/config').ExpoConfig} */
// Config plugins of packages hoisted to the repo root (expo-notifications) need `expo`, which stays in mobile/node_modules.
process.env.NODE_PATH = [require("path").join(__dirname, "node_modules"), process.env.NODE_PATH].filter(Boolean).join(require("path").delimiter)
require("module").Module._initPaths()

const appJson = require("./app.json")
const os = require("os")

function pickLanIpv4() {
  for (const ifaces of Object.values(os.networkInterfaces())) {
    for (const iface of ifaces ?? []) {
      if (iface.family === "IPv4" && !iface.internal) return iface.address
    }
  }
  return null
}

/**
 * Expo Go on a phone cannot reach the dev machine via localhost.
 * Expo web in the browser must keep localhost (see mobile/lib/api.ts normalizeDevApiBase).
 */
function resolveDevApiUrl() {
  const explicit = (process.env.EXPO_PUBLIC_API_URL || "http://localhost:3002").trim().replace(/\/+$/, "")
  // A store build with a development address would open to nothing: stop it here instead.
  if (process.env.EAS_BUILD_PROFILE === "production" && !/^https:\/\//i.test(explicit)) {
    throw new Error(`EXPO_PUBLIC_API_URL must be the live https address for a production build (got ${explicit}). Set it in the EAS production environment.`)
  }
  if (process.env.EXPO_PUBLIC_DEV_USE_LOCALHOST === "1") return explicit
  if (process.env.EXPO_PUBLIC_DEV_WEB === "1") return explicit
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(explicit)) {
    const lan = pickLanIpv4()
    if (lan) return `http://${lan}:3002`
  }
  return explicit
}

module.exports = () => {
  const apiUrl = resolveDevApiUrl()
  const gateDefault =
    process.env.NODE_ENV === "production" ? "on" : "off"
  const gateRaw = (process.env.EXPO_PUBLIC_CIUNA_SEND_VERIFICATION_GATE || gateDefault)
    .trim()
    .toLowerCase()
  const sendVerificationGateOff = ["0", "false", "off", "no"].includes(gateRaw)
  if (process.env.NODE_ENV !== "production") {
    console.log("[expo] EXPO_PUBLIC_API_URL resolved to", apiUrl)
    if (sendVerificationGateOff) {
      console.log("[expo] Send Bitbanker verification gate: OFF (dev)")
    }
  }
  // Local native builds on a network that cannot reach YooMoney's pod server (git.yoomoney.ru) can set SKIP_YOOKASSA=1
  // to leave out react-native-yookassa and its config plugin. Off by default: normal and EAS builds include YooKassa.
  const skipYooKassa = process.env.SKIP_YOOKASSA === "1"
  const plugins = skipYooKassa
    ? (appJson.expo.plugins || []).filter((p) => !String(Array.isArray(p) ? p[0] : p).includes("withYooKassa"))
    : appJson.expo.plugins
  return {
    expo: {
      ...appJson.expo,
      plugins,
      extra: {
        ...appJson.expo.extra,
        apiUrl,
        sendVerificationGateOff,
      },
    },
  }
}
