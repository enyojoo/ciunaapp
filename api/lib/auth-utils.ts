import { reportError } from "@/lib/error-report"
import { type NextRequest } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { createServerClient } from "./supabase"
import { getAccessTokenFromRequest } from "./supabase-server-helpers"
import { needsSecondStep } from "./office/two-step"
import { MerchantError } from "./merchant/errors"

export interface AuthenticatedUser {
  id: string
  email: string
  isAdmin: boolean
  profile: any
  /** The account has an authenticator and this session has not entered its code. */
  secondStepPending?: boolean
}

export type AuthRequestOptions = {
  /**
   * When true, a valid JWT without a `public.users` / `admin_users` row still authenticates
   * (minimal profile). Use for flows where the profile row is created async after auth signup.
   */
  allowMissingProfile?: boolean
}

/**
 * Get authenticated user from request - uses same pattern as admin-auth-utils
 * First gets user from session using anon key, then checks users/admin_users with service role
 */
export async function getAuthenticatedUser(
  request: NextRequest,
  options?: AuthRequestOptions
): Promise<AuthenticatedUser | null> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    
    // Get access token from cookies (same as admin-auth-utils)
    const token = getAccessTokenFromRequest(request)
    
    if (!token) {
      if (process.env.NODE_ENV === 'development') {
        console.log("No authentication token found")
        const allCookies = request.cookies.getAll()
        console.log("Available cookies:", allCookies.map(c => c.name))
      }
      return null
    }

    // Create anon client to verify token and get user (same as admin-auth-utils)
    const anonClient = createClient(supabaseUrl, supabaseAnonKey)
    const { data: { user }, error: userError } = await anonClient.auth.getUser(token)
    
    if (userError || !user) {
      console.log("Failed to get user from token:", userError?.message)
      return null
    }

    console.log("Authenticated user found:", user.id, user.email)

    // Use service role client to check users/admin_users table (bypasses RLS) - same as admin-auth-utils
    const serverClient = createServerClient()
    let userProfile = null
    let isAdmin = false

    // Try regular users table first
    const { data: regularUser, error: regularUserError } = await serverClient
      .from("users")
      .select("*")
      .eq("id", user.id)
      .single()

    if (regularUser && !regularUserError) {
      userProfile = regularUser
      isAdmin = false
      console.log("Regular user authenticated:", regularUser.email)
    } else {
      // Check admin_users table
      const { data: adminUser, error: adminError } = await serverClient
        .from("admin_users")
        .select("*")
        .eq("id", user.id)
        .single()

      if (adminUser && !adminError) {
        userProfile = adminUser
        isAdmin = true
        console.log("Admin user authenticated:", adminUser.email)
      }
    }

    if (!userProfile) {
      if (options?.allowMissingProfile) {
        return {
          id: user.id,
          email: user.email!,
          isAdmin: false,
          profile: { id: user.id, status: null },
        }
      }
      console.log("User profile not found in database")
      return null
    }

    // Check if user is active (if status field exists)
    if (userProfile.status && userProfile.status !== "active") {
      console.log("User account is not active:", userProfile.status)
      return null
    }

    // An account waiting to be deleted is signed out everywhere at once, even with a token that has not expired.
    if ((userProfile as { deleted_at?: string | null }).deleted_at) return null

    console.log("User verified:", userProfile.email)

    return {
      id: user.id,
      email: user.email!,
      isAdmin,
      profile: userProfile,
      secondStepPending: needsSecondStep(user, token),
    }
  } catch (error) {
    console.error("Authentication error:", error)
    return null
  }
}

/**
 * Require authentication - throws error if not authenticated
 */
export async function requireAuth(
  request: NextRequest,
  options?: AuthRequestOptions
): Promise<AuthenticatedUser> {
  const user = await getAuthenticatedUser(request, options)
  
  if (!user) {
    throw new Error("Authentication required")
  }

  // Align with getAuthenticatedUser: null/missing status is treated as active (schema default is 'active').
  const st = user.profile.status
  if (st && st !== "active") {
    throw new Error("Account is suspended")
  }

  return user
}

/**
 * Require admin authentication - throws error if not admin
 */
export async function requireAdmin(request: NextRequest): Promise<AuthenticatedUser> {
  const user = await requireAuth(request)
  
  if (!user.isAdmin) {
    throw new Error("Admin access required")
  }
  
  return user
}

/**
 * Require user authentication (non-admin) - throws error if admin or not authenticated
 */
export async function requireUser(
  request: NextRequest,
  options?: AuthRequestOptions
): Promise<AuthenticatedUser> {
  const user = await requireAuth(request, options)
  
  if (user.isAdmin) {
    throw new Error("Admin users cannot access user APIs")
  }

  // The app asks for the code at sign-in; this stops a password-only session from changing anything without it.
  if (user.secondStepPending && !["GET", "HEAD", "OPTIONS"].includes(request.method)) throw new MerchantError("TWO_STEP_NEEDED", 403)
  
  return user
}

/**
 * Validate user access to specific resource
 */
export function validateUserAccess(user: AuthenticatedUser, resourceUserId: string): boolean {
  if (user.isAdmin) {
    return true // Admins can access all resources
  }
  
  return user.id === resourceUserId
}

/**
 * Validate user access and throw error if not allowed
 */
export function requireUserAccess(user: AuthenticatedUser, resourceUserId: string): void {
  if (!validateUserAccess(user, resourceUserId)) {
    throw new Error("Access denied: You can only access your own resources")
  }
}

/**
 * Create standardized API error response
 */
export function createErrorResponse(message: string, status: number = 500, errorCode?: string) {
  return Response.json(
    {
      error: message,
      ...(errorCode ? { errorCode } : {}),
      timestamp: new Date().toISOString(),
    },
    { status },
  )
}

/**
 * Create standardized API success response
 */
export function createSuccessResponse(data: any, status: number = 200) {
  return Response.json(
    {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    },
    { status }
  )
}

/**
 * Wrap API handler with error handling
 * Supports both handlers with and without params
 * In Next.js 15, params can be a Promise, so we handle that
 */
export function withErrorHandling(
  handler: (request: NextRequest, context?: any) => Promise<Response>
) {
  return async (
    request: NextRequest,
    context?: any
  ): Promise<Response> => {
    try {
      let resolvedContext = context
      if (context && typeof context === "object" && context !== null && "then" in context) {
        resolvedContext = await (context as Promise<unknown>)
      } else if (
        context &&
        typeof context === "object" &&
        context !== null &&
        "params" in context &&
        (context as { params?: unknown }).params &&
        typeof (context as { params: unknown }).params === "object" &&
        (context as { params: object }) &&
        "then" in ((context as { params: { then?: unknown } }).params as object)
      ) {
        const ctx = context as { params: Promise<unknown> }
        resolvedContext = {
          ...ctx,
          params: await ctx.params,
        }
      }
      return await handler(request, resolvedContext)
    } catch (error) {
      if (error instanceof MerchantError && error.code === "TWO_STEP_NEEDED") return createErrorResponse("Enter your authenticator code to continue", 403, "TWO_STEP_NEEDED")
      if (error instanceof Error) {
        switch (error.message) {
          case "Authentication required":
            if (process.env.NODE_ENV === "development") {
              console.debug("API:", error.message)
            }
            return createErrorResponse("Authentication required", 401)
          case "Admin access required":
            if (process.env.NODE_ENV === "development") {
              console.debug("API:", error.message)
            }
            return createErrorResponse("Admin access required", 403)
          case "Admin permission required":
            return createErrorResponse("You do not have permission to do this", 403)
          case "Account is suspended":
            if (process.env.NODE_ENV === "development") {
              console.debug("API:", error.message)
            }
            return createErrorResponse("Account is suspended", 403)
          default:
            console.error("API Error:", error)
            void reportError({ source: "api", message: error.message, stack: error.stack, route: new URL(request.url).pathname, requestId: request.headers.get("x-request-id") || undefined })
            return createErrorResponse(
              process.env.NODE_ENV === "development" 
                ? error.message 
                : "Internal server error",
              500
            )
        }
      }

      console.error("API Error:", error)
      void reportError({ source: "api", message: String(error), route: new URL(request.url).pathname })
      return createErrorResponse("Internal server error", 500)
    }
  }
}
