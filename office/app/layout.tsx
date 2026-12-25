import type { Metadata } from "next"
import localFont from "next/font/local"
import { I18nProvider } from "@/lib/i18n"
import { AuthProvider } from "@/lib/auth-context"
import { ProtectedRouteWrapper } from "@/components/auth/protected-route-wrapper"
import { OfficeShell } from "@/components/layout/office-dashboard-layout"
import Script from "next/script"
import "./globals.css"

// Smoke-test mode: NEXT_PUBLIC_OFFICE_MOCK=1 loads /dev-mock.js (fake admin session, empty API). Off everywhere else.
const mock = process.env.NEXT_PUBLIC_OFFICE_MOCK === "1"
const mockRef = mock ? (process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co").replace(/^https?:\/\//, "").split(".")[0] : undefined

/** Onest, the Ciuna typeface (Latin and Cyrillic), the same four weights as Seller and the app. */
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
  title: "Ciuna Office",
  description: "Ciuna back office",
  metadataBase: new URL("https://bk.ciuna.com"),
  icons: {
    icon: "https://seeqjiebmrnolcyydewj.supabase.co/storage/v1/object/public/brand/Ciuna%20favicon.png",
  },
  robots: {
    index: false,
    follow: false,
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning data-supabase-ref={mockRef}>
      <head>{mock ? <Script src="/dev-mock.js" strategy="beforeInteractive" /> : null}</head>
      <body className={`font-sans ${onest.variable}`} suppressHydrationWarning>
        <AuthProvider>
        <I18nProvider>
            <ProtectedRouteWrapper><OfficeShell>{children}</OfficeShell></ProtectedRouteWrapper>
          </I18nProvider>
      </AuthProvider>
      </body>
    </html>
  )
}
