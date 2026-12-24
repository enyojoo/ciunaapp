"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth-context"
import { Loader2, Lock } from "lucide-react"
import { BrandLogo } from "@ciuna/shared"
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { supabase } from "@/lib/supabase"
import { officeFetch } from "@/lib/api-client"
import { t } from "@/lib/i18n"
import { CodeForm } from "@/components/auth/code-form"
import { loadAdminMe } from "@/lib/permissions"
import { needsCode, verifiedFactorId, verifyCode } from "@/lib/two-step"

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const router = useRouter()
  const { user, isAdmin, loading, signOut } = useAuth()
  /** Set when the password was right and the account has an authenticator. */
  const [factorId, setFactorId] = useState<string | null>(null)
  const [codeError, setCodeError] = useState<string | null>(null)

  useEffect(() => {
    if (loading || !user || !isAdmin) return
    let live = true
    void (async () => {
      if (!(await needsCode())) {
        if (live) router.replace("/dashboard")
        return
      }
      const id = await verifiedFactorId().catch(() => null)
      if (!live) return
      if (id) setFactorId(id)
      else setError(t("Could not check two-step sign-in. Reload the page."))
    })()
    return () => { live = false }
  }, [user, isAdmin, loading, router])

  const submitCode = async (code: string) => {
    if (!factorId) return
    setIsLoading(true)
    setCodeError(null)
    const ok = await verifyCode(factorId, code)
    if (!ok) {
      setIsLoading(false)
      return setCodeError(t("That code did not work. Check the newest code in your app."))
    }
    await loadAdminMe(true)
    router.replace("/dashboard")
  }

  const startOver = async () => {
    await signOut()
    setFactorId(null)
    setCodeError(null)
    setPassword("")
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")

    const trimmedEmail = email.trim()

    try {
      const statusRes = await officeFetch("/api/auth/login-attempt/status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: trimmedEmail }),
      })
      if (statusRes.ok) {
        const lockBody = (await statusRes.json()) as { locked?: boolean; remainingMinutes?: number }
        if (lockBody.locked) {
          const mins = lockBody.remainingMinutes ?? 0
          setError(t("Account is temporarily locked. Please try again in {mins} minutes.", { mins }))
          return
        }
      }

      const response = await officeFetch("/api/auth/admin/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: trimmedEmail, password }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || t("Login failed"))
      }

      if (!data.success) {
        throw new Error(t("Login failed"))
      }

      if (data.session) {
        const { error: sessionError } = await supabase.auth.setSession(data.session)
        if (sessionError) {
          console.error("Session set error:", sessionError)
          throw new Error(t("Failed to set session"))
        }
      } else {
        throw new Error(t("No session returned"))
      }

      // The effect above goes on to the dashboard, or asks for the code first.
    } catch (err: any) {
      setError(err.message || t("Login failed"))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="w-full gap-3 py-5">
      <CardHeader className="gap-2">
        <BrandLogo size="lg" className="h-7" />
        <h1 className="sr-only">{t("Sign in to Office")}</h1>
        <CardDescription>{t("Staff sign-in")}</CardDescription>
      </CardHeader>
      <CardContent>
        {factorId ? (
          <div className="space-y-3">
            <CodeForm submitLabel={t("Verify and sign in")} error={codeError} busy={isLoading} onSubmit={(c) => void submitCode(c)} />
            <Button variant="ghost" className="w-full" onClick={() => void startOver()}>{t("Use a different account")}</Button>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate={false}>
          {error && (
            <Alert variant="destructive" role="alert" className="border-0 bg-destructive-surface text-destructive-text">
              <AlertDescription className="text-destructive-text">{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="email">{t("Work email")}</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@ciuna.com"
              className="h-12"
              required
              disabled={isLoading}
              autoComplete="email"
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">{t("Password")}</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t("Enter your password")}
              className="h-12 pl-10"
              required
              disabled={isLoading}
              autoComplete="current-password"
              />
            </div>
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            {isLoading ? t("Signing in…") : t("Sign in")}
          </Button>
        </form>
        )}
      </CardContent>
    </Card>
  )
}
