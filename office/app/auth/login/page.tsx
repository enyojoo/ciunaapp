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

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const router = useRouter()
  const { user, isAdmin, loading } = useAuth()

  useEffect(() => {
    if (loading) return
    if (user && isAdmin) {
      router.replace("/dashboard")
    }
  }, [user, isAdmin, loading, router])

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
          setError(`Account is temporarily locked. Please try again in ${mins} minutes.`)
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
        throw new Error(data.error || "Login failed")
      }

      if (!data.success) {
        throw new Error("Login failed")
      }

      if (data.session) {
        const { error: sessionError } = await supabase.auth.setSession(data.session)
        if (sessionError) {
          console.error("Session set error:", sessionError)
          throw new Error("Failed to set session")
        }
      } else {
        throw new Error("No session returned")
      }

      setTimeout(() => {
        router.push("/dashboard")
      }, 500)
    } catch (err: any) {
      setError(err.message || "Login failed")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="w-full gap-3 py-5">
      <CardHeader className="gap-2">
        <BrandLogo size="lg" className="h-7" />
        <h1 className="sr-only">Sign in to Office</h1>
        <CardDescription>Staff sign-in</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate={false}>
          {error && (
            <Alert variant="destructive" role="alert" className="border-0 bg-destructive-surface text-destructive-text">
              <AlertDescription className="text-destructive-text">{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="email">Work email</Label>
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
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="h-12 pl-10"
              required
              disabled={isLoading}
              autoComplete="current-password"
              />
            </div>
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            {isLoading ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
