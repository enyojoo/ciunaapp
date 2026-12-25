import { type NextRequest } from "next/server"
import { createServerClient } from "@/lib/supabase"
import { createClient } from "@supabase/supabase-js"
import { getAccessTokenFromRequest } from "@/lib/supabase-server-helpers"
import { adminCanLegacy, legacyAdminPermission } from "@/lib/admin-roles"
import { needsSecondStep } from "@/lib/office/two-step"
import { MerchantError } from "@/lib/merchant/errors"
import { inRegion } from "@/lib/office/regions"

export const SUPER_ADMIN_ROLE = "super_admin" as const

export interface AdminUser {
  id: string
  email: string
  isAdmin: boolean
  role: string
  name: string
}

/**
 * The one place an Office request is authenticated: the token is verified, the person must be active in admin_users,
 * and someone with an authenticator must have entered its code. "two_step" means only the password step was done.
 */
async function authenticateAdmin(request: NextRequest): Promise<AdminUser | "two_step" | null> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    
    // Get access token from cookies
    const token = getAccessTokenFromRequest(request)
    
    if (!token) {
      console.log("No authentication token found")
      const allCookies = request.cookies.getAll()
      console.log("Available cookies:", allCookies.map(c => c.name))
      return null
    }

    // Create anon client to verify token and get user
    const anonClient = createClient(supabaseUrl, supabaseAnonKey)
    const { data: { user }, error: userError } = await anonClient.auth.getUser(token)
    
    if (userError || !user) {
      console.log("Failed to get user from token:", userError?.message)
      return null
    }

    console.log("Authenticated user found:", user.id, user.email)

    // getUser returns the account's factors, so nobody without an authenticator is ever asked for a code.
    const twoStep = needsSecondStep(user, token)

    // Use service role client to check admin_users table (bypasses RLS)
    const serverClient = createServerClient()
    const { data: adminUser, error: adminError } = await serverClient
      .from("admin_users")
      .select("*")
      .eq("id", user.id)
      .single()
    
    if (adminError || !adminUser) {
      console.log("User is not an admin:", adminError?.message)
      return null
    }

    // Check if admin user is active (if status field exists)
    if (adminUser.status && adminUser.status !== "active") {
      console.log("Admin user is not active:", adminUser.status)
      return null
    }

    if (!inRegion(adminUser.regions)) {
      console.log("Admin user has no access to this country")
      return null
    }

    if (twoStep) return "two_step"

    console.log("Admin user verified:", adminUser.email)

    return {
      id: adminUser.id,
      email: adminUser.email,
      isAdmin: true,
      role: adminUser.role || "admin",
      name: adminUser.name || ""
    }
  } catch (error) {
    console.error("Admin auth error:", error)
    return null
  }
}

/** The signed-in Office user, or null. A password-only session of someone with an authenticator is also null. */
export async function getAdminUser(request: NextRequest): Promise<AdminUser | null> {
  const found = await authenticateAdmin(request)
  return found === "two_step" ? null : found
}

export class AdminForbiddenError extends Error {
  constructor(public permission: string) {
    super("Admin permission required")
    this.name = "AdminForbiddenError"
  }
}

export async function requireAdmin(request: NextRequest): Promise<AdminUser> {
  const user = await authenticateAdmin(request)
  if (user === "two_step") {
    // `adminRoute` answers 403 TWO_STEP_NEEDED; older routes match on the message and refuse as they always have.
    const refused = new MerchantError("TWO_STEP_NEEDED", 403)
    refused.message = "Admin access required"
    throw refused
  }
  if (!user) {
    throw new Error("Admin access required")
  }
  // Legacy routes get their permission from the path, so no route can be reached by a role the matrix excludes.
  const needed = legacyAdminPermission(new URL(request.url).pathname, request.method)
  if (needed && !adminCanLegacy(user.role, needed)) throw new AdminForbiddenError(needed)
  return user
}

export class SuperAdminRequiredError extends Error {
  constructor(message = "Super admin access required") {
    super(message)
    this.name = "SuperAdminRequiredError"
  }
}

export async function requireSuperAdmin(request: NextRequest): Promise<AdminUser> {
  const user = await requireAdmin(request)
  if (user.role !== SUPER_ADMIN_ROLE) {
    throw new SuperAdminRequiredError()
  }
  return user
}
