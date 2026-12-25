import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import { ToastProvider } from "@ciuna/ui-web"
import { UiStringsBridge } from "@/components/ui-strings-bridge"
import { I18nProvider } from "@/lib/i18n"
import { SessionProvider } from "@/lib/session"
import Script from "next/script"
import "./globals.css"

/** Onest, the Ciuna typeface (Latin and Cyrillic), same four weights as the app. System fonts cover other scripts. */
const onest = localFont({
  src: [
    { path: "./fonts/Onest_400Regular.ttf", weight: "400", style: "normal" },
    { path: "./fonts/Onest_500Medium.ttf", weight: "500", style: "normal" },
    { path: "./fonts/Onest_600SemiBold.ttf", weight: "600", style: "normal" },
    { path: "./fonts/Onest_700Bold.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-onest",
  display: "swap",
  fallback: ["system-ui", "-apple-system", "Segoe UI", "Roboto", "Noto Sans", "sans-serif"],
})

export const metadata: Metadata = {
  title: { default: "Ciuna Seller", template: "%s · Ciuna Seller" },
  description: "Run your store or expert business on Ciuna.",
  applicationName: "Ciuna Seller",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Ciuna Seller", statusBarStyle: "default" },
  icons: { icon: "https://seeqjiebmrnolcyydewj.supabase.co/storage/v1/object/public/brand/Ciuna%20favicon.png" },
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#F6F4EF" }

// Design-review demo mode: NEXT_PUBLIC_SELLER_MOCK=1 loads /dev-mock.js (fake session + canned API). Off everywhere else.
const mock = process.env.NEXT_PUBLIC_SELLER_MOCK === "1"
// Same fallback as lib/supabase.ts, so the fake session is stored where the app looks for it.
const mockRef = mock ? (process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co").replace(/^https?:\/\//, "").split(".")[0] : undefined

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning data-supabase-ref={mockRef}>
      <body className={`font-sans ${onest.variable}`} suppressHydrationWarning>
        {mock ? <Script src="/dev-mock.js" strategy="beforeInteractive" /> : null}
        <I18nProvider>
          <UiStringsBridge>
          <ToastProvider>
            <SessionProvider>{children}</SessionProvider>
          </ToastProvider>
          </UiStringsBridge>
        </I18nProvider>
      </body>
    </html>
  )
}
