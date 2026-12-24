import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Sign in - Ciuna",
  description: "Sign in to Ciuna Office",
  robots: {
    index: false,
    follow: false,
  },
}

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center overflow-y-auto bg-background px-4 py-8">
      <main className="w-full max-w-[325px]">{children}</main>
    </div>
  )
}
