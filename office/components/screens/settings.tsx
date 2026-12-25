"use client"

import { StatusBadge as ToneBadge } from "@/components/ui/status-badge"
import { Toast } from "@/components/ui/toast"
import { useState, useEffect, useRef, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Save,
  Edit,
  Plus,
  Trash2,
  CreditCard,
  QrCode,
  Building2,
  MoreHorizontal,
  X,
  Upload,
  Info,
  Coins,
  Smartphone,
} from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Textarea } from "@/components/ui/textarea"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Checkbox } from "@/components/ui/checkbox"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { intlLocale, t, tn } from "@/lib/i18n"
import { supabase } from "@/lib/supabase"
import { officeDataStore } from "@/lib/office-data-store"
import { officeFetch } from "@/lib/api-client"
import { officeWrite } from "@/lib/office-write"
import { usePermissions } from "@/lib/permissions"
import { HubServiceLinesManager, type HubServiceLine } from "@/components/settings/hub-service-lines-manager"
import { SellerGuidesManager } from "@/components/settings/seller-guides-manager"
import { Chips } from "@/components/records/record-ui"
import { LIVE_REGIONS, MOBILE_MONEY } from "@ciuna/shared"
import { localCountryName } from "@/lib/country-service"
import { OfficeAdminUsersPanel, type AdminUserRow } from "@/components/settings/office-admin-users-panel"

const REFERRAL_HELP_POLICY_CURRENCY =
  "Thresholds and fixed rewards are interpreted in this currency (FX uses your exchange rates)."
const REFERRAL_HELP_PERCENT_OF_SEND =
  "Enter as a percentage (e.g. 0.5 means 0.5% of each send in policy currency)."
const REFERRAL_HELP_DURATION =
  "From each referral's first qualifying completed send; end date is fixed when first calculated. Later changes here do not move existing referrals' windows."
const REFERRAL_HELP_COMMISSION_TIERS =
  "Each number is the top of a range for the current UTC quarter. Example: 5 means that rate applies from 1 to 5 qualified referees, 10 means the next rate applies from 6 to 10."
import {
  getAccountTypeConfigFromCurrency,
  getAccountTypeFromCurrency,
  validateField,
  formatFieldValue,
} from "@/lib/currency-account-types"

const REFERRAL_PERCENT_DURATION_OPTIONS = [3, 6, 8, 12] as const

/** English keeps the raw value (capitalised by CSS); "##" tells these apart from other uses of the words. */
const METHOD_TYPE_LABELS: Record<string, string> = {
  bank_account: "bank account##method type",
  qr_code: "qr code##method type",
  stablecoin: "stablecoin##method type",
  mobile_money: "mobile money##method type",
}

type ReferralPercentTierRow = {
  min_qualified_referees_in_quarter: number
  percent_of_send: number
}

function defaultReferralPercentTiers(): ReferralPercentTierRow[] {
  return [{ min_qualified_referees_in_quarter: 5, percent_of_send: 0.005 }]
}

function parseReferralPercentTiers(raw: unknown, fallbackPercent: number): ReferralPercentTierRow[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [{ min_qualified_referees_in_quarter: 5, percent_of_send: fallbackPercent }]
  }
  const rows: ReferralPercentTierRow[] = []
  for (const item of raw) {
    if (!item || typeof item !== "object") continue
    const o = item as Record<string, unknown>
    const min = Number(o.min_qualified_referees_in_quarter ?? o.min ?? 0)
    const pct = Number(o.percent_of_send ?? o.percent ?? fallbackPercent)
    if (!Number.isFinite(min) || !Number.isFinite(pct)) continue
    rows.push({
      min_qualified_referees_in_quarter: Math.max(0, Math.floor(min)),
      percent_of_send: pct,
    })
  }
  if (rows.length === 0) {
    return [{ min_qualified_referees_in_quarter: 5, percent_of_send: fallbackPercent }]
  }
  rows.sort((a, b) => a.min_qualified_referees_in_quarter - b.min_qualified_referees_in_quarter)
  const dedup: ReferralPercentTierRow[] = []
  for (const r of rows) {
    const last = dedup[dedup.length - 1]
    if (last && last.min_qualified_referees_in_quarter === r.min_qualified_referees_in_quarter) {
      dedup[dedup.length - 1] = r
    } else {
      dedup.push(r)
    }
  }
  return dedup
}

interface SystemSetting {
  id: string
  key: string
  value: string
  data_type: string
  category: string
  description?: string
  is_active: boolean
  created_at: string
  updated_at: string
}

interface Currency {
  id: string
  code: string
  name: string
  symbol: string
  flag_svg: string
  status: string
  created_at: string
  updated_at: string
}

interface PaymentMethod {
  id: string
  currency: string
  type: string
  provider?: string
  name: string
  account_name?: string
  account_number?: string
  bank_name?: string
  routing_number?: string
  sort_code?: string
  iban?: string
  swift_bic?: string
  qr_code_data?: string
  crypto_asset?: string
  crypto_network?: string
  wallet_address?: string
  instructions?: string
  completion_timer_seconds?: number
  /** Present once office-controls.sql has run. */
  reference_format?: string | null
  regions?: string[] | null
  is_default: boolean
  status: string
  created_at: string
  updated_at: string
}

const SETTINGS_TAB_IDS = new Set([
  "platform",
  "payment",
  "security",
  "referrals",
  "hubServices",
  "sellerGuides",
  "admin",
])

const REGION_NAMES: Record<string, string> = { RU: "Russia" }

function StatusPill({ status }: { status: string }) {
  return <ToneBadge tone={status === "active" ? "success" : "neutral"}>{status === "active" ? t("Live##settings") : status === "inactive" ? t("Disabled##method") : status}</ToneBadge>
}

/** How money reaches recipients: a bank account everywhere it can be received, and mobile money where it is switched on. */
function PayoutWays({ currencies }: { currencies: { code: string; status?: string; can_receive?: boolean; mobile_money_payouts?: boolean; flag_svg?: string }[] }) {
  const rows = currencies.flatMap((c) => [
    { c, way: "Bank transfer", on: c.status === "active" && c.can_receive !== false },
    ...(MOBILE_MONEY[c.code as keyof typeof MOBILE_MONEY] && c.mobile_money_payouts !== undefined ? [{ c, way: "Mobile money", on: c.status === "active" && c.can_receive !== false && c.mobile_money_payouts === true }] : []),
  ])
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <Table>
        <TableHeader><TableRow><TableHead>{t("Method")}</TableHead><TableHead>{t("Rail")}</TableHead><TableHead>{t("Currency")}</TableHead><TableHead>{t("Status")}</TableHead></TableRow></TableHeader>
        <TableBody>
          {rows.map(({ c, way, on }) => (
            <TableRow key={c.code + way}>
              <TableCell className="font-medium">{t(way)} · {c.code}</TableCell>
              <TableCell className="text-sm">{t("Manual")}</TableCell>
              <TableCell><span className="flex items-center gap-2 [&_svg]:h-4 [&_svg]:w-6"><span aria-hidden dangerouslySetInnerHTML={{ __html: c.flag_svg ?? "" }} />{c.code}</span></TableCell>
              <TableCell><ToneBadge tone={on ? "success" : "neutral"}>{on ? t("Live##settings") : t("Off##settings")}</ToneBadge></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  )
}

// The same underlined tabs as the other pages; pills are for filters.
const SECTION_TAB = "h-11 shrink-0 rounded-none border-0 border-b-2 border-transparent bg-transparent px-0 text-muted-foreground hover:bg-transparent hover:text-foreground focus-visible:ring-inset focus-visible:ring-offset-0 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground"

export default function AdminSettingsPage() {
  const [systemSettings, setSystemSettings] = useState<SystemSetting[]>([])
  const [currencies, setCurrencies] = useState<Currency[]>([])
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([])
  const [paymentView, setPaymentView] = useState<"in" | "out">("in")
  const [activeTab, setActiveTab] = useState("platform")
  const handleSettingsTabChange = (value: string) => {
    setActiveTab(value)
    setNotice(null)
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href)
      url.searchParams.set("tab", value)
      window.history.replaceState(null, "", `${url.pathname}?${url.searchParams.toString()}`)
    }
  }

  const [saving, setSaving] = useState(false)
  const { can } = usePermissions()
  const canRates = can("rates.manage")
  const [pmError, setPmError] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null)
  const [deletingMethod, setDeletingMethod] = useState<PaymentMethod | null>(null)
  const [isAddPaymentMethodOpen, setIsAddPaymentMethodOpen] = useState(false)
  const [isEditPaymentMethodOpen, setIsEditPaymentMethodOpen] = useState(false)
  const [editingPaymentMethod, setEditingPaymentMethod] = useState<PaymentMethod | null>(null)
  const [isEditingSecuritySettings, setIsEditingSecuritySettings] = useState(false)
  const [newPaymentMethod, setNewPaymentMethod] = useState({
    currency: "",
    type: "bank_account",
    name: "",
    account_name: "",
    account_number: "",
    bank_name: "",
    routing_number: "",
    sort_code: "",
    iban: "",
    swift_bic: "",
    qr_code_data: "",
    crypto_asset: "",
    crypto_network: "",
    wallet_address: "",
    instructions: "",
    is_default: false,
    provider: "manual",
  })

  // Add these state variables after the existing state declarations
  const [qrCodeFile, setQrCodeFile] = useState<File | null>(null)
  const [editingQrCodeFile, setEditingQrCodeFile] = useState<File | null>(null)
  const [uploadingQrCode, setUploadingQrCode] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const editFileInputRef = useRef<HTMLInputElement>(null)

  // Platform configuration derived from system settings
  const [platformConfig, setPlatformConfig] = useState({
    maintenanceMode: false,
    registrationEnabled: true,
    emailVerificationRequired: true,
    baseCurrency: "NGN",
  })

  // Security settings derived from system settings
  const [securitySettings, setSecuritySettings] = useState({
    sessionTimeout: 30,
    passwordMinLength: 8,
    maxLoginAttempts: 5,
    accountLockoutDuration: 15,
  })

  const [originalSecuritySettings, setOriginalSecuritySettings] = useState({
    sessionTimeout: 30,
    passwordMinLength: 8,
    maxLoginAttempts: 5,
    accountLockoutDuration: 15,
  })

  const [hubServiceLines, setHubServiceLines] = useState<HubServiceLine[]>([])
  const [adminUsers, setAdminUsers] = useState<AdminUserRow[]>([])
  const [initialSettingsLoadComplete, setInitialSettingsLoadComplete] = useState(false)

  const [referralProgram, setReferralProgram] = useState({
    program_active: true,
    mode: "threshold" as "threshold" | "percent" | "tier",
    policy_currency: "USD",
    reward_amount: 5,
    threshold_send_amount: 500,
    percent_of_send: 0.005,
    percent_reward_duration_months: 6 as 3 | 6 | 8 | 12,
    percent_tiers: defaultReferralPercentTiers(),
  })

  useEffect(() => {
    if (typeof window !== "undefined") {
      const tab = new URLSearchParams(window.location.search).get("tab")
      if (tab && SETTINGS_TAB_IDS.has(tab)) {
        setActiveTab(tab)
      }
    }
    loadAllData()
  }, [])

  const loadHubServiceLines = useCallback(async () => {
    try {
      const res = await officeFetch("/api/admin/hub/service-lines")
      if (!res.ok) throw new Error("Failed to load hub service lines")
      const j = await res.json()
      setHubServiceLines((j.serviceLines || []) as HubServiceLine[])
    } catch (error) {
      console.error("Error loading hub service lines:", error)
      setHubServiceLines([])
    }
  }, [])

  const loadAdminUsers = useCallback(async () => {
    try {
      const res = await officeFetch("/api/admin/admin-users")
      const j = await res.json().catch(() => ({}))
      if (!res.ok) {
        console.error("Error loading admin users:", j?.error || res.statusText)
        setAdminUsers([])
        return
      }
      setAdminUsers((j.adminUsers || []) as AdminUserRow[])
    } catch (error) {
      console.error("Error loading admin users:", error)
      setAdminUsers([])
    }
  }, [])

  const loadAllData = async () => {
    try {
      await Promise.all([
        loadSystemSettings(),
        loadCurrencies(),
        loadPaymentMethods(),
        loadHubServiceLines(),
        loadAdminUsers(),
      ])
    } catch (error) {
      console.error("Error loading data:", error)
    } finally {
      try {
        await officeDataStore.refreshAllData()
      } catch (e) {
        console.error("Office data refresh after settings load:", e)
      }
      setInitialSettingsLoadComplete(true)
    }
  }



  const loadSystemSettings = async () => {
    try {
      const { data, error } = await supabase
        .from("system_settings")
        .select("*")
        .eq("is_active", true)
        .order("category", { ascending: true })

      if (error) throw error

      setSystemSettings(data || [])

      // Update platform config from settings
      const settings = data || []
      const newPlatformConfig = { ...platformConfig }
      const newSecuritySettings = { ...securitySettings }

      settings.forEach((setting) => {
        switch (setting.key) {
          case "maintenance_mode":
            newPlatformConfig.maintenanceMode = setting.value === "true"
            break
          case "registration_enabled":
            newPlatformConfig.registrationEnabled = setting.value === "true"
            break
          case "email_verification_required":
            newPlatformConfig.emailVerificationRequired = setting.value === "true"
            break
          case "base_currency":
            newPlatformConfig.baseCurrency = setting.value
            break
          case "session_timeout":
            newSecuritySettings.sessionTimeout = Number.parseInt(setting.value)
            break
          case "password_min_length":
            newSecuritySettings.passwordMinLength = Number.parseInt(setting.value)
            break
          case "max_login_attempts":
            newSecuritySettings.maxLoginAttempts = Number.parseInt(setting.value)
            break
          case "account_lockout_duration":
            newSecuritySettings.accountLockoutDuration = Number.parseInt(setting.value)
            break
          case "referral_program": {
            let raw: unknown = setting.value
            if (typeof raw === "string") {
              try {
                raw = JSON.parse(raw)
              } catch {
                break
              }
            }
            if (raw && typeof raw === "object") {
              const r = raw as Record<string, unknown>
              setReferralProgram({
                program_active: Boolean(r.program_active ?? true),
                mode:
                  r.mode === "tier" ? "tier" : r.mode === "percent" ? "percent" : "threshold",
                policy_currency: typeof r.policy_currency === "string" ? r.policy_currency : "USD",
                reward_amount: Number(r.reward_amount ?? 5),
                threshold_send_amount: Number(r.threshold_send_amount ?? 500),
                percent_of_send: Number(r.percent_of_send ?? 0.005),
                percent_reward_duration_months: (() => {
                  const n = Number(r.percent_reward_duration_months ?? 6)
                  return (REFERRAL_PERCENT_DURATION_OPTIONS as readonly number[]).includes(n)
                    ? (n as 3 | 6 | 8 | 12)
                    : 6
                })(),
                percent_tiers: parseReferralPercentTiers(
                  r.percent_tiers,
                  Number(r.percent_of_send ?? 0.005),
                ),
              })
            }
            break
          }
        }
      })

      setPlatformConfig(newPlatformConfig)
      setSecuritySettings(newSecuritySettings)
      setOriginalSecuritySettings(newSecuritySettings)
    } catch (error) {
      console.error("Error loading system settings:", error)
    }
  }

  const loadCurrencies = async () => {
    try {
      const { data, error } = await supabase.from("currencies").select("*").order("code", { ascending: true })

      if (error) throw error
      setCurrencies(data || [])
    } catch (error) {
      console.error("Error loading currencies:", error)
    }
  }

  const loadPaymentMethods = async () => {
    try {
      const { data, error } = await supabase
        .from("payment_methods")
        .select("*")
        .order("currency", { ascending: true })
        .order("is_default", { ascending: false })

      if (error) throw error
      setPaymentMethods(data || [])
    } catch (error) {
      console.error("Error loading payment methods:", error)
    }
  }


  const saveSettings = (settings: { key: string; value: unknown }[]) => officeWrite("/api/admin/system-settings", "PUT", { settings })
  const failed = (fallback: string, error: unknown) => setNotice({ tone: "error", text: error instanceof Error ? error.message : fallback })

  const handlePlatformConfigChange = async (key: string, value: any) => {
    setNotice(null)
    setPlatformConfig({ ...platformConfig, [key]: value })
    try {
      const settingKey = key === "baseCurrency" ? "base_currency" : key.replace(/([A-Z])/g, "_$1").toLowerCase()
      await saveSettings([{ key: settingKey, value }])

      // If base currency changed, refresh data
      if (key === "baseCurrency") {
        // Refresh currencies and payment methods when base currency changes
        await Promise.all([loadCurrencies(), loadPaymentMethods()])
      }
    } catch (error) {
      // Revert the change if it failed
      setPlatformConfig(platformConfig)
      failed(t("Could not save the setting. Try again."), error)
    }
  }

  const handleSecuritySettingsChange = (key: string, value: number) => {
    setSecuritySettings({ ...securitySettings, [key]: value })
  }

  const handleSaveSecuritySettings = async () => {
    setSaving(true)
    try {
      await saveSettings([
        { key: "session_timeout", value: securitySettings.sessionTimeout },
        { key: "password_min_length", value: securitySettings.passwordMinLength },
        { key: "max_login_attempts", value: securitySettings.maxLoginAttempts },
        { key: "account_lockout_duration", value: securitySettings.accountLockoutDuration },
      ])

      setOriginalSecuritySettings(securitySettings)
      setIsEditingSecuritySettings(false)
      setNotice({ tone: "ok", text: t("Security settings saved.") })
    } catch (error) {
      console.error("Error saving security settings:", error)
      failed(t("Could not save security settings. Try again."), error)
    } finally {
      setSaving(false)
    }
  }

  const handleCancelSecuritySettings = () => {
    setSecuritySettings(originalSecuritySettings)
    setIsEditingSecuritySettings(false)
  }

  const handleSaveReferralProgram = async () => {
    setSaving(true)
    try {
      const policy = referralProgram.policy_currency.trim().toUpperCase() || "USD"
      const normalizedTiers = parseReferralPercentTiers(
        referralProgram.percent_tiers,
        referralProgram.percent_of_send,
      )
      const payload = {
        program_active: referralProgram.program_active,
        mode: referralProgram.mode,
        policy_currency: policy,
        reward_amount: referralProgram.reward_amount,
        threshold_send_amount: referralProgram.threshold_send_amount,
        percent_of_send: referralProgram.percent_of_send,
        percent_reward_duration_months: referralProgram.percent_reward_duration_months,
        percent_tiers: normalizedTiers,
      }
      await saveSettings([{ key: "referral_program", value: payload }])
      await loadSystemSettings()
      setNotice({ tone: "ok", text: t("Referral program saved.") })
    } catch (error) {
      console.error("Error saving referral program:", error)
      failed(t("Could not save the referral program. Try again."), error)
    } finally {
      setSaving(false)
    }
  }

  const handleQrCodeFileSelect = (file: File, isEditing = false) => {
    const allowedTypes = ["image/svg+xml", "image/png", "image/jpeg"]
    if (!allowedTypes.includes(file.type)) {
      console.error("Only SVG, PNG, and JPEG, files are allowed for QR codes")
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      console.error("File size must be less than 5MB")
      return
    }

    if (isEditing) {
      setEditingQrCodeFile(file)
    } else {
      setQrCodeFile(file)
    }
  }

  const uploadQrCodeFile = async (file: File): Promise<string> => {
    const form = new FormData()
    form.set("file", file)
    const { data } = await officeWrite<{ url: string }>("/api/admin/payment-methods/qr", "POST", form)
    return data.url
  }

  /** After an applied change, read the list again; a change waiting for approval leaves it as it was. */
  const paymentWrite = async (path: string, method: "POST" | "PATCH" | "DELETE", body?: unknown) => {
    setPmError(null)
    setNotice(null)
    const { pending } = await officeWrite(path, method, body)
    if (!pending) await loadPaymentMethods()
  }
  const paymentFailed = (error: unknown) => {
    const text = error instanceof Error ? error.message : t("Could not save the payment method. Try again.")
    setPmError(text)
    setNotice({ tone: "error", text })
  }

  const handleAddPaymentMethod = async () => {
    setSaving(true)
    try {
      let qrCodeData = newPaymentMethod.qr_code_data

      // Upload QR code file if provided
      if (newPaymentMethod.type === "qr_code" && qrCodeFile) {
        setUploadingQrCode(true)
        qrCodeData = await uploadQrCodeFile(qrCodeFile)
      }

      const pt = newPaymentMethod.type
      const bankish = pt === "bank_account"
      const mobile = pt === "mobile_money"
      const stable = pt === "stablecoin"
      const qr = pt === "qr_code"

      await paymentWrite("/api/admin/payment-methods", "POST", {
          currency: newPaymentMethod.currency,
          type: pt,
          name: newPaymentMethod.name,
          account_name: bankish || mobile ? newPaymentMethod.account_name || null : null,
          account_number: bankish || mobile ? newPaymentMethod.account_number || null : null,
          bank_name: bankish ? newPaymentMethod.bank_name || null : null,
          routing_number: bankish ? newPaymentMethod.routing_number || null : null,
          sort_code: bankish ? newPaymentMethod.sort_code || null : null,
          iban: bankish ? newPaymentMethod.iban || null : null,
          swift_bic: bankish ? newPaymentMethod.swift_bic || null : null,
          qr_code_data: qr ? qrCodeData || null : null,
          crypto_asset: stable ? newPaymentMethod.crypto_asset.trim() || null : null,
          crypto_network: stable ? newPaymentMethod.crypto_network.trim() || null : null,
          wallet_address: stable ? newPaymentMethod.wallet_address.trim() || null : null,
          instructions: newPaymentMethod.instructions || null,
          provider: newPaymentMethod.provider || "manual",
          is_default: newPaymentMethod.is_default,
          status: "active",
        })

      setNewPaymentMethod({
        currency: "",
        type: "bank_account",
        name: "",
        account_name: "",
        account_number: "",
        bank_name: "",
        routing_number: "",
        sort_code: "",
        iban: "",
        swift_bic: "",
        qr_code_data: "",
        crypto_asset: "",
        crypto_network: "",
        wallet_address: "",
        instructions: "",
        is_default: false,
        provider: "manual",
      })
      setQrCodeFile(null)
      setIsAddPaymentMethodOpen(false)
    } catch (error) {
      paymentFailed(error)
    } finally {
      setSaving(false)
      setUploadingQrCode(false)
    }
  }

  const handleEditPaymentMethod = async () => {
    if (!editingPaymentMethod) return

    setSaving(true)
    try {
      let qrCodeData = editingPaymentMethod.qr_code_data

      // Upload new QR code file if provided
      if (editingPaymentMethod.type === "qr_code" && editingQrCodeFile) {
        setUploadingQrCode(true)
        qrCodeData = await uploadQrCodeFile(editingQrCodeFile)
      }

      const ept = editingPaymentMethod.type
      const ebank = ept === "bank_account"
      const emobile = ept === "mobile_money"
      const estable = ept === "stablecoin"
      const eqr = ept === "qr_code"

      await paymentWrite(`/api/admin/payment-methods/${editingPaymentMethod.id}`, "PATCH", {
          currency: editingPaymentMethod.currency,
          type: ept,
          name: editingPaymentMethod.name,
          account_name: ebank || emobile ? editingPaymentMethod.account_name || null : null,
          account_number: ebank || emobile ? editingPaymentMethod.account_number || null : null,
          bank_name: ebank ? editingPaymentMethod.bank_name || null : null,
          routing_number: ebank ? editingPaymentMethod.routing_number || null : null,
          sort_code: ebank ? editingPaymentMethod.sort_code || null : null,
          iban: ebank ? editingPaymentMethod.iban || null : null,
          swift_bic: ebank ? editingPaymentMethod.swift_bic || null : null,
          qr_code_data: eqr ? qrCodeData || null : null,
          crypto_asset: estable ? (editingPaymentMethod.crypto_asset || "").trim() || null : null,
          crypto_network: estable ? (editingPaymentMethod.crypto_network || "").trim() || null : null,
          wallet_address: estable ? (editingPaymentMethod.wallet_address || "").trim() || null : null,
          instructions: editingPaymentMethod.instructions || null,
          provider: editingPaymentMethod.provider || "manual",
          is_default: editingPaymentMethod.is_default,
          ...("reference_format" in editingPaymentMethod ? { reference_format: editingPaymentMethod.reference_format?.trim() || null, regions: editingPaymentMethod.regions ?? null } : {}),
        })

      setEditingPaymentMethod(null)
      setEditingQrCodeFile(null)
      setIsEditPaymentMethodOpen(false)
    } catch (error) {
      paymentFailed(error)
    } finally {
      setSaving(false)
      setUploadingQrCode(false)
    }
  }

  const handleTogglePaymentMethodStatus = async (id: string) => {
    const method = paymentMethods.find((pm) => pm.id === id)
    if (!method) return

    const newStatus = method.status === "active" ? "inactive" : "active"
    try {
      await paymentWrite(`/api/admin/payment-methods/${id}`, "PATCH", { status: newStatus })
    } catch (error) {
      paymentFailed(error)
    }
  }

  const handleSetDefaultPaymentMethod = async (id: string) => {
    try {
      await paymentWrite(`/api/admin/payment-methods/${id}`, "PATCH", { is_default: true })
    } catch (error) {
      paymentFailed(error)
    }
  }

  const handleDeletePaymentMethod = async (id: string) => {
    try {
      await paymentWrite(`/api/admin/payment-methods/${id}`, "DELETE")
    } catch (error) {
      paymentFailed(error)
    }
  }


  const handleEditClick = (method: PaymentMethod) => {
    setPmError(null)
    setEditingPaymentMethod({ ...method })
    setIsEditPaymentMethodOpen(true)
  }


  const getPaymentMethodIcon = (type: string) => {
    if (type === "qr_code") return <QrCode className="h-4 w-4" />
    if (type === "stablecoin") return <Coins className="h-4 w-4" />
    if (type === "mobile_money") return <Smartphone className="h-4 w-4" />
    return <Building2 className="h-4 w-4" />
  }

  const getCurrencyFlag = (currencyCode: string) => {
    const currency = currencies.find((c) => c.code === currencyCode)
    return currency?.flag_svg ? <div dangerouslySetInnerHTML={{ __html: currency.flag_svg }} /> : null
  }


  return (
    <>
      <div className="space-y-6">
        <PageHeader title={activeTab === "payment" ? t("Payment methods") : activeTab === "hubServices" ? t("Hub services") : activeTab === "admin" ? t("Roles") : t("Settings")} />

        <Toast message={notice?.tone === "ok" ? notice.text : null} />
        {notice?.tone === "error" ? <p role="alert" className="rounded-md bg-destructive-surface px-4 py-3 text-sm text-destructive-text">{notice.text}</p> : null}

        <Tabs value={activeTab} onValueChange={handleSettingsTabChange} className="space-y-6">
          <TabsList className="w-full flex-nowrap gap-6 overflow-x-auto border-b" aria-label={t("Settings sections")}>
            <TabsTrigger className={SECTION_TAB} value="platform">{t("Platform")}</TabsTrigger>
            <TabsTrigger className={SECTION_TAB} value="payment">{t("Payment methods")}</TabsTrigger>
            <TabsTrigger className={SECTION_TAB} value="security">{t("Security")}</TabsTrigger>
            <TabsTrigger className={SECTION_TAB} value="referrals">{t("Referrals")}</TabsTrigger>
            <TabsTrigger className={SECTION_TAB} value="hubServices">{t("Hub services")}</TabsTrigger>
            <TabsTrigger className={SECTION_TAB} value="sellerGuides">{t("Seller guides")}</TabsTrigger>
            <TabsTrigger className={SECTION_TAB} value="admin">{t("Roles")}</TabsTrigger>
          </TabsList>

          {/* Platform Configuration */}
          <TabsContent value="platform">
            <Card>
              <CardHeader>
                <CardTitle>{t("Platform configuration")}</CardTitle>
                <CardDescription>{t("Switches that apply to the whole platform. Each change saves as soon as you make it.")}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="divide-y [&>div]:gap-4 [&>div]:py-4 [&>div:first-child]:pt-0 [&>div:last-child]:pb-0">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="maintenance">{t("Maintenance mode")}</Label>
                      <p className="text-sm text-muted-foreground">{t("Enable to temporarily disable user access")}</p>
                    </div>
                    <Switch
                      id="maintenance"
                      checked={platformConfig.maintenanceMode}
                      onCheckedChange={(checked) => handlePlatformConfigChange("maintenanceMode", checked)}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="registration">{t("Registration enabled")}</Label>
                      <p className="text-sm text-muted-foreground">{t("Allow new user registrations")}</p>
                    </div>
                    <Switch
                      id="registration"
                      checked={platformConfig.registrationEnabled}
                      onCheckedChange={(checked) => handlePlatformConfigChange("registrationEnabled", checked)}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="emailVerification">{t("Email verification required")}</Label>
                      <p className="text-sm text-muted-foreground">{t("Require email verification for new accounts")}</p>
                    </div>
                    <Switch
                      id="emailVerification"
                      checked={platformConfig.emailVerificationRequired}
                      onCheckedChange={(checked) => handlePlatformConfigChange("emailVerificationRequired", checked)}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="baseCurrency">{t("Base currency for reporting")}</Label>
                      <p className="text-sm text-muted-foreground">
                        {t("Default currency for displaying transaction amounts and reports")}
                      </p>
                    </div>
                    <Select
                      value={platformConfig.baseCurrency}
                      onValueChange={(value) => handlePlatformConfigChange("baseCurrency", value)}
                    >
                      <SelectTrigger id="baseCurrency" className="w-48">
                        <SelectValue placeholder={t("Select base currency")} />
                      </SelectTrigger>
                      <SelectContent>
                        {currencies
                          .filter((c) => c.status === "active")
                          .map((currency) => (
                            <SelectItem key={currency.code} value={currency.code}>
                              <div className="flex items-center gap-3">
                                <div dangerouslySetInnerHTML={{ __html: currency.flag_svg }} />
                                <div className="font-medium">{currency.code}</div>
                              </div>
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>


          </TabsContent>

          {/* Payment Methods */}
          <TabsContent value="payment">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Chips label={t("Payment direction")} value={paymentView} onChange={setPaymentView} items={[{ value: "in", label: t("Customer pay-in") }, { value: "out", label: t("Send payout") }]} />
                {canRates && paymentView === "in" ? (
                  <Button className="h-10" onClick={() => { setPmError(null); setIsAddPaymentMethodOpen(true) }}>
                    <Plus className="h-4 w-4" aria-hidden />
                    {t("Add payment method")}
                  </Button>
                ) : null}
              </div>
                  <Sheet
                    open={isAddPaymentMethodOpen}
                    onOpenChange={setIsAddPaymentMethodOpen}
                    size="lg"
                    title={t("Add payment method")}
                    description={t("Choose a currency and type, then fill in the details customers need to pay.")}
                    bodyClassName="space-y-4"
                    footer={
                      <>
                        {pmError ? <p role="alert" className="mr-auto text-sm text-destructive-text">{pmError}</p> : null}
                        <Button variant="outline" onClick={() => setIsAddPaymentMethodOpen(false)} className="h-10">
                          {t("Cancel")}
                        </Button>
                        <Button
                          onClick={handleAddPaymentMethod}
                          disabled={(() => {
                            if (saving || uploadingQrCode || !newPaymentMethod.currency || !newPaymentMethod.name) {
                              return true
                            }

                            if (newPaymentMethod.type === "qr_code") {
                              return !qrCodeFile && !newPaymentMethod.qr_code_data
                            }

                            if (newPaymentMethod.type === "bank_account") {
                              const accountConfig = getAccountTypeConfigFromCurrency(newPaymentMethod.currency)
                              const requiredFields = accountConfig.requiredFields

                              for (const field of requiredFields) {
                                const fieldValue = newPaymentMethod[field as keyof typeof newPaymentMethod]
                                if (!fieldValue || (typeof fieldValue === "string" && !fieldValue.trim())) {
                                  return true
                                }
                              }
                            }

                            if (newPaymentMethod.type === "stablecoin") {
                              if (
                                !newPaymentMethod.crypto_asset?.trim() ||
                                !newPaymentMethod.crypto_network?.trim() ||
                                !newPaymentMethod.wallet_address?.trim()
                              ) {
                                return true
                              }
                            }

                            if (newPaymentMethod.type === "mobile_money") {
                              if (
                                !newPaymentMethod.account_name?.trim() ||
                                !newPaymentMethod.account_number?.trim()
                              ) {
                                return true
                              }
                            }

                            return false
                          })()}
                          className="h-10"
                        >
                          {saving ? t("Adding…") : t("Add payment method")}
                        </Button>
                      </>
                    }
                  >
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="currency">{t("Currency *")}</Label>
                            <Select
                              value={newPaymentMethod.currency}
                              onValueChange={(value) => setNewPaymentMethod({ ...newPaymentMethod, currency: value })}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder={t("Select currency")} />
                              </SelectTrigger>
                              <SelectContent>
                                {currencies
                                  .filter((c) => c.status === "active")
                                  .map((currency) => (
                                    <SelectItem key={currency.code} value={currency.code}>
                                      <div className="flex items-center gap-3">
                                        <div dangerouslySetInnerHTML={{ __html: currency.flag_svg }} />
                                        <div className="font-medium">
                                          {currency.code} - {currency.name}
                                        </div>
                                      </div>
                                    </SelectItem>
                                  ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="type">{t("Type *")}</Label>
                            <Select
                              value={newPaymentMethod.type}
                              onValueChange={(value) => setNewPaymentMethod({ ...newPaymentMethod, type: value })}
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="bank_account">
                                  <div className="flex items-center gap-2">
                                    <Building2 className="h-4 w-4" />
                                    {t("Bank Account")}
                                  </div>
                                </SelectItem>
                                <SelectItem value="qr_code">
                                  <div className="flex items-center gap-2">
                                    <QrCode className="h-4 w-4" />
                                    {t("QR Code")}
                                  </div>
                                </SelectItem>
                                <SelectItem value="stablecoin">
                                  <div className="flex items-center gap-2">
                                    <Coins className="h-4 w-4" />
                                    {t("Stablecoin")}
                                  </div>
                                </SelectItem>
                                <SelectItem value="mobile_money">
                                  <div className="flex items-center gap-2">
                                    <Smartphone className="h-4 w-4" />
                                    {t("Mobile money")}
                                  </div>
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="name">{t("Display Name *")}</Label>
                          <Input
                            id="name"
                            value={newPaymentMethod.name}
                            onChange={(e) => setNewPaymentMethod({ ...newPaymentMethod, name: e.target.value })}
                            placeholder={t("e.g., Sberbank Russia, SberPay QR")}
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="provider">{t("Provider")}</Label>
                          <Select
                            value={newPaymentMethod.provider || "manual"}
                            onValueChange={(value) =>
                              setNewPaymentMethod({
                                ...newPaymentMethod,
                                provider: value,
                                ...(value === "bitbanker"
                                  ? { type: "qr_code", currency: newPaymentMethod.currency || "RUB" }
                                  : {}),
                              })
                            }
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="manual">{t("Manual (bank / QR instructions)")}</SelectItem>
                              <SelectItem value="bitbanker">{t("Bitbanker SBP (API, RUB)")}</SelectItem>
                            </SelectContent>
                          </Select>
                          {newPaymentMethod.provider === "bitbanker" ? (
                            <p className="text-xs text-muted-foreground">
                              {t("No bank fields required. Checkout generates SBP QR via Bitbanker API.")}
                            </p>
                          ) : null}
                        </div>

                        {newPaymentMethod.type === "bank_account" && (() => {
                          const accountConfig = newPaymentMethod.currency
                            ? getAccountTypeConfigFromCurrency(newPaymentMethod.currency)
                            : null

                          if (!accountConfig) {
                            return (
                              <div className="text-sm text-muted-foreground p-4 bg-paper rounded-lg">
                                {t("Please select a currency first to see the required fields")}
                              </div>
                            )
                          }

                          return (
                            <>
                              {/* Account Name - Always required */}
                              <div className="space-y-2">
                                <Label htmlFor="accountName">
                                  {t(accountConfig.fieldLabels.account_name)} *
                                </Label>
                                <Input
                                  id="accountName"
                                  value={newPaymentMethod.account_name}
                                  onChange={(e) =>
                                    setNewPaymentMethod({ ...newPaymentMethod, account_name: e.target.value })
                                  }
                                  placeholder={t(accountConfig.fieldPlaceholders.account_name)}
                                />
                              </div>

                              {/* Bank Name - Always required */}
                              <div className="space-y-2">
                                <Label htmlFor="bankName">
                                  {t(accountConfig.fieldLabels.bank_name)} *
                                </Label>
                                <Input
                                  id="bankName"
                                  value={newPaymentMethod.bank_name}
                                  onChange={(e) =>
                                    setNewPaymentMethod({ ...newPaymentMethod, bank_name: e.target.value })
                                  }
                                  placeholder={t(accountConfig.fieldPlaceholders.bank_name)}
                                />
                              </div>

                              {/* US Account Fields */}
                              {accountConfig.accountType === "us" && (
                                <>
                                  <div className="space-y-2">
                                    <Label htmlFor="routingNumber">
                                      {t(accountConfig.fieldLabels.routing_number)} *
                                    </Label>
                                    <Input
                                      id="routingNumber"
                                      value={newPaymentMethod.routing_number}
                                      onChange={(e) => {
                                        const value = e.target.value.replace(/\D/g, "").slice(0, 9)
                                        setNewPaymentMethod({ ...newPaymentMethod, routing_number: value })
                                      }}
                                      placeholder={t(accountConfig.fieldPlaceholders.routing_number)}
                                      maxLength={9}
                                    />
                                  </div>
                                  <div className="space-y-2">
                                    <Label htmlFor="accountNumber">
                                      {t(accountConfig.fieldLabels.account_number)} *
                                    </Label>
                                    <Input
                                      id="accountNumber"
                                      value={newPaymentMethod.account_number}
                                      onChange={(e) =>
                                        setNewPaymentMethod({ ...newPaymentMethod, account_number: e.target.value })
                                      }
                                      placeholder={t(accountConfig.fieldPlaceholders.account_number)}
                                    />
                                  </div>
                                </>
                              )}

                              {/* UK Account Fields */}
                              {accountConfig.accountType === "uk" && (
                                <>
                                  <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                      <Label htmlFor="sortCode">
                                        {t(accountConfig.fieldLabels.sort_code)} *
                                      </Label>
                                      <Input
                                        id="sortCode"
                                        value={newPaymentMethod.sort_code}
                                        onChange={(e) => {
                                          const value = e.target.value.replace(/\D/g, "").slice(0, 6)
                                          setNewPaymentMethod({ ...newPaymentMethod, sort_code: value })
                                        }}
                                        placeholder={t(accountConfig.fieldPlaceholders.sort_code)}
                                        maxLength={6}
                                      />
                                    </div>
                                    <div className="space-y-2">
                                      <Label htmlFor="accountNumber">
                                        {t(accountConfig.fieldLabels.account_number)} *
                                      </Label>
                                      <Input
                                        id="accountNumber"
                                        value={newPaymentMethod.account_number}
                                        onChange={(e) =>
                                          setNewPaymentMethod({ ...newPaymentMethod, account_number: e.target.value })
                                        }
                                        placeholder={t(accountConfig.fieldPlaceholders.account_number)}
                                      />
                                    </div>
                                  </div>
                                  <div className="space-y-2">
                                    <Label htmlFor="iban">
                                      {t("{label} (Optional)", { label: t(accountConfig.fieldLabels.iban) })}
                                    </Label>
                                    <Input
                                      id="iban"
                                      value={newPaymentMethod.iban}
                                      onChange={(e) =>
                                        setNewPaymentMethod({ ...newPaymentMethod, iban: e.target.value.toUpperCase() })
                                      }
                                      placeholder={t(accountConfig.fieldPlaceholders.iban)}
                                    />
                                  </div>
                                  <div className="space-y-2">
                                    <Label htmlFor="swiftBic">
                                      {t("{label} (Optional)", { label: t(accountConfig.fieldLabels.swift_bic) })}
                                    </Label>
                                    <Input
                                      id="swiftBic"
                                      value={newPaymentMethod.swift_bic}
                                      onChange={(e) =>
                                        setNewPaymentMethod({ ...newPaymentMethod, swift_bic: e.target.value.toUpperCase() })
                                      }
                                      placeholder={t(accountConfig.fieldPlaceholders.swift_bic)}
                                    />
                                  </div>
                                </>
                              )}

                              {/* EURO Account Fields */}
                              {accountConfig.accountType === "euro" && (
                                <>
                                  <div className="space-y-2">
                                    <Label htmlFor="iban">
                                      {t(accountConfig.fieldLabels.iban)} *
                                    </Label>
                                    <Input
                                      id="iban"
                                      value={newPaymentMethod.iban}
                                      onChange={(e) =>
                                        setNewPaymentMethod({ ...newPaymentMethod, iban: e.target.value.toUpperCase() })
                                      }
                                      placeholder={t(accountConfig.fieldPlaceholders.iban)}
                                    />
                                  </div>
                                  <div className="space-y-2">
                                    <Label htmlFor="swiftBic">
                                      {t("{label} (Optional)", { label: t(accountConfig.fieldLabels.swift_bic) })}
                                    </Label>
                                    <Input
                                      id="swiftBic"
                                      value={newPaymentMethod.swift_bic}
                                      onChange={(e) =>
                                        setNewPaymentMethod({ ...newPaymentMethod, swift_bic: e.target.value.toUpperCase() })
                                      }
                                      placeholder={t(accountConfig.fieldPlaceholders.swift_bic)}
                                    />
                                  </div>
                                </>
                              )}

                              {/* Generic Account Fields */}
                              {accountConfig.accountType === "generic" && (
                                <div className="space-y-2">
                                  <Label htmlFor="accountNumber">
                                    {t(accountConfig.fieldLabels.account_number)} *
                                  </Label>
                                  <Input
                                    id="accountNumber"
                                    value={newPaymentMethod.account_number}
                                    onChange={(e) =>
                                      setNewPaymentMethod({ ...newPaymentMethod, account_number: e.target.value })
                                    }
                                    placeholder={t(accountConfig.fieldPlaceholders.account_number)}
                                  />
                                </div>
                              )}
                            </>
                          )
                        })()}

                        {newPaymentMethod.type === "qr_code" && (
                          <>
                            <div className="space-y-2">
                              <Label htmlFor="qrCodeFile">{t("Upload QR Code *")}</Label>
                              <input
                                type="file"
                                ref={fileInputRef}
                                onChange={(e) => {
                                  const file = e.target.files?.[0]
                                  if (file) handleQrCodeFileSelect(file)
                                }}
                                accept=".svg,.png,.jpg,.jpeg,.pdf"
                                className="hidden"
                              />
                              <div className="flex items-center gap-4">
                                <Button
                                  type="button"
                                  variant="outline"
                                  onClick={() => fileInputRef.current?.click()}
                                  className="flex items-center gap-2"
                                >
                                  <Upload className="h-4 w-4" />
                                  {qrCodeFile ? t("Change File") : t("Select File")}
                                </Button>
                                {qrCodeFile && (
                                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <span>{qrCodeFile.name}</span>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => setQrCodeFile(null)}
                                      className="h-6 w-6 p-0"
                                    >
                                      <X className="h-3 w-3" />
                                    </Button>
                                  </div>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground">{t("Supported formats: SVG, PNG, JPEG (Max 5MB)")}</p>
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="instructions">{t("Instructions")}</Label>
                              <Textarea
                                id="instructions"
                                value={newPaymentMethod.instructions}
                                onChange={(e) =>
                                  setNewPaymentMethod({ ...newPaymentMethod, instructions: e.target.value })
                                }
                                placeholder={t("Instructions for users on how to use this QR code")}
                                rows={3}
                              />
                            </div>
                          </>
                        )}

                        {newPaymentMethod.type === "stablecoin" && (
                          <>
                            <div className="space-y-2">
                              <Label htmlFor="cryptoAsset">{t("Asset *")}</Label>
                              <Input
                                id="cryptoAsset"
                                value={newPaymentMethod.crypto_asset}
                                onChange={(e) =>
                                  setNewPaymentMethod({ ...newPaymentMethod, crypto_asset: e.target.value })
                                }
                                placeholder={t("e.g. USDC")}
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="cryptoNetwork">{t("Network *")}</Label>
                              <Input
                                id="cryptoNetwork"
                                value={newPaymentMethod.crypto_network}
                                onChange={(e) =>
                                  setNewPaymentMethod({ ...newPaymentMethod, crypto_network: e.target.value })
                                }
                                placeholder={t("e.g. Solana, Ethereum")}
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="walletAddress">{t("Wallet address *")}</Label>
                              <Input
                                id="walletAddress"
                                value={newPaymentMethod.wallet_address}
                                onChange={(e) =>
                                  setNewPaymentMethod({ ...newPaymentMethod, wallet_address: e.target.value })
                                }
                                placeholder={t("Deposit address")}
                                className="font-mono text-sm"
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="instructionsStable">{t("Instructions")}</Label>
                              <Textarea
                                id="instructionsStable"
                                value={newPaymentMethod.instructions}
                                onChange={(e) =>
                                  setNewPaymentMethod({ ...newPaymentMethod, instructions: e.target.value })
                                }
                                placeholder={t("Optional notes for users (e.g. confirm network before sending)")}
                                rows={3}
                              />
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {t("The app shows a QR code encoding this address so users can scan with a wallet.")}
                            </p>
                          </>
                        )}

                        {newPaymentMethod.type === "mobile_money" && (
                          <>
                            <div className="space-y-2">
                              <Label htmlFor="mobileMoneyName">{t("Name *")}</Label>
                              <Input
                                id="mobileMoneyName"
                                value={newPaymentMethod.account_name}
                                onChange={(e) =>
                                  setNewPaymentMethod({ ...newPaymentMethod, account_name: e.target.value })
                                }
                                placeholder={t("Account or business name")}
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="mobileMoneyPhone">{t("Phone number *")}</Label>
                              <Input
                                id="mobileMoneyPhone"
                                type="tel"
                                value={newPaymentMethod.account_number}
                                onChange={(e) =>
                                  setNewPaymentMethod({
                                    ...newPaymentMethod,
                                    account_number: e.target.value.replace(/\s/g, ""),
                                  })
                                }
                                placeholder={t("e.g. +234…")}
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="instructionsMobile">{t("Instructions")}</Label>
                              <Textarea
                                id="instructionsMobile"
                                value={newPaymentMethod.instructions}
                                onChange={(e) =>
                                  setNewPaymentMethod({ ...newPaymentMethod, instructions: e.target.value })
                                }
                                placeholder={t("Optional instructions for paying via mobile money")}
                                rows={3}
                              />
                            </div>
                          </>
                        )}

                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="isDefault"
                            checked={newPaymentMethod.is_default}
                            onCheckedChange={(checked) =>
                              setNewPaymentMethod({ ...newPaymentMethod, is_default: checked as boolean })
                            }
                          />
                          <Label htmlFor="isDefault" className="text-sm font-medium">
                            {t("Set as default payment method for this currency")}
                          </Label>
                        </div>

                      </div>
                  </Sheet>

                  <Sheet
                    open={isEditPaymentMethodOpen}
                    onOpenChange={setIsEditPaymentMethodOpen}
                    title={
                      <span className="flex flex-wrap items-center gap-2">
                        {editingPaymentMethod ? `${editingPaymentMethod.name} · ${editingPaymentMethod.currency}` : t("Edit payment method")}
                        {editingPaymentMethod ? <StatusPill status={editingPaymentMethod.status} /> : null}
                      </span>
                    }
                    description={editingPaymentMethod ? t('Shown to customers as "{name}" with the instructions below. Providers are named only here.', { name: editingPaymentMethod.name }) : undefined}
                    footer={editingPaymentMethod && canRates && (
                      <>
                            {pmError ? <p role="alert" className="mr-auto text-sm text-destructive-text">{pmError}</p> : null}
                            <Button
                              variant="outline"
                              size="lg"
                              className="flex-1"
                              disabled={saving}
                              onClick={() => {
                                const id = editingPaymentMethod.id
                                setIsEditPaymentMethodOpen(false)
                                void handleTogglePaymentMethodStatus(id)
                              }}
                            >
                              {editingPaymentMethod.status === "active" ? t("Disable") : t("Enable")}
                            </Button>
                            <Button
                              onClick={handleEditPaymentMethod}
                              disabled={(() => {
                                if (
                                  saving ||
                                  uploadingQrCode ||
                                  !editingPaymentMethod.currency ||
                                  !editingPaymentMethod.name
                                ) {
                                  return true
                                }

                                if (editingPaymentMethod.type === "qr_code") {
                                  return !editingQrCodeFile && !editingPaymentMethod.qr_code_data
                                }

                                if (editingPaymentMethod.type === "bank_account") {
                                  const accountConfig = getAccountTypeConfigFromCurrency(
                                    editingPaymentMethod.currency
                                  )
                                  const requiredFields = accountConfig.requiredFields

                                  for (const field of requiredFields) {
                                    const fieldValue = editingPaymentMethod[field as keyof typeof editingPaymentMethod]
                                    if (!fieldValue || (typeof fieldValue === "string" && !fieldValue.trim())) {
                                      return true
                                    }
                                  }
                                }

                                if (editingPaymentMethod.type === "stablecoin") {
                                  if (
                                    !(editingPaymentMethod.crypto_asset || "").trim() ||
                                    !(editingPaymentMethod.crypto_network || "").trim() ||
                                    !(editingPaymentMethod.wallet_address || "").trim()
                                  ) {
                                    return true
                                  }
                                }

                                if (editingPaymentMethod.type === "mobile_money") {
                                  if (
                                    !(editingPaymentMethod.account_name || "").trim() ||
                                    !(editingPaymentMethod.account_number || "").trim()
                                  ) {
                                    return true
                                  }
                                }

                                return false
                              })()}
                              size="lg"
                              className="flex-1"
                            >
                              {saving ? t("Saving...") : t("Save changes")}
                            </Button>
                      </>
                    )}
                  >
                      {editingPaymentMethod && (
                          <div className="space-y-4">
                          <div className="space-y-2">
                            <Label htmlFor="editName">{t("Customer-facing name *")}</Label>
                            <Input
                              id="editName"
                              value={editingPaymentMethod.name}
                              onChange={(e) =>
                                setEditingPaymentMethod({ ...editingPaymentMethod, name: e.target.value })
                              }
                              placeholder={t("e.g., Sberbank Russia, SberPay QR")}
                            />
                          </div>

                          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            {editingPaymentMethod.provider === "bitbanker" ? t("Checkout creates the payment QR") : t("Instructions customers see")}
                          </h3>

                          {editingPaymentMethod.type === "bank_account" && (() => {
                            const accountConfig = editingPaymentMethod.currency
                              ? getAccountTypeConfigFromCurrency(editingPaymentMethod.currency)
                              : null

                            if (!accountConfig) {
                              return (
                                <div className="text-sm text-muted-foreground p-4 bg-paper rounded-lg">
                                  {t("Please select a currency first to see the required fields")}
                                </div>
                              )
                            }

                            return (
                              <>
                                {/* Account Name - Always required */}
                                <div className="space-y-2">
                                  <Label htmlFor="editAccountName">
                                    {t(accountConfig.fieldLabels.account_name)} *
                                  </Label>
                                  <Input
                                    id="editAccountName"
                                    value={editingPaymentMethod.account_name || ""}
                                    onChange={(e) =>
                                      setEditingPaymentMethod({ ...editingPaymentMethod, account_name: e.target.value })
                                    }
                                    placeholder={t(accountConfig.fieldPlaceholders.account_name)}
                                  />
                                </div>

                                {/* Bank Name - Always required */}
                                <div className="space-y-2">
                                  <Label htmlFor="editBankName">
                                    {t(accountConfig.fieldLabels.bank_name)} *
                                  </Label>
                                  <Input
                                    id="editBankName"
                                    value={editingPaymentMethod.bank_name || ""}
                                    onChange={(e) =>
                                      setEditingPaymentMethod({ ...editingPaymentMethod, bank_name: e.target.value })
                                    }
                                    placeholder={t(accountConfig.fieldPlaceholders.bank_name)}
                                  />
                                </div>

                                {/* US Account Fields */}
                                {accountConfig.accountType === "us" && (
                                  <>
                                    <div className="space-y-2">
                                      <Label htmlFor="editRoutingNumber">
                                        {t(accountConfig.fieldLabels.routing_number)} *
                                      </Label>
                                      <Input
                                        id="editRoutingNumber"
                                        value={editingPaymentMethod.routing_number || ""}
                                        onChange={(e) => {
                                          const value = e.target.value.replace(/\D/g, "").slice(0, 9)
                                          setEditingPaymentMethod({ ...editingPaymentMethod, routing_number: value })
                                        }}
                                        placeholder={t(accountConfig.fieldPlaceholders.routing_number)}
                                        maxLength={9}
                                      />
                                    </div>
                                    <div className="space-y-2">
                                      <Label htmlFor="editAccountNumber">
                                        {t(accountConfig.fieldLabels.account_number)} *
                                      </Label>
                                      <Input
                                        id="editAccountNumber"
                                        value={editingPaymentMethod.account_number || ""}
                                        onChange={(e) =>
                                          setEditingPaymentMethod({
                                            ...editingPaymentMethod,
                                            account_number: e.target.value,
                                          })
                                        }
                                        placeholder={t(accountConfig.fieldPlaceholders.account_number)}
                                      />
                                    </div>
                                  </>
                                )}

                                {/* UK Account Fields */}
                                {accountConfig.accountType === "uk" && (
                                  <>
                                    <div className="grid grid-cols-2 gap-4">
                                      <div className="space-y-2">
                                        <Label htmlFor="editSortCode">
                                          {t(accountConfig.fieldLabels.sort_code)} *
                                        </Label>
                                        <Input
                                          id="editSortCode"
                                          value={editingPaymentMethod.sort_code || ""}
                                          onChange={(e) => {
                                            const value = e.target.value.replace(/\D/g, "").slice(0, 6)
                                            setEditingPaymentMethod({ ...editingPaymentMethod, sort_code: value })
                                          }}
                                          placeholder={t(accountConfig.fieldPlaceholders.sort_code)}
                                          maxLength={6}
                                        />
                                      </div>
                                      <div className="space-y-2">
                                        <Label htmlFor="editAccountNumber">
                                          {t(accountConfig.fieldLabels.account_number)} *
                                        </Label>
                                        <Input
                                          id="editAccountNumber"
                                          value={editingPaymentMethod.account_number || ""}
                                          onChange={(e) =>
                                            setEditingPaymentMethod({
                                              ...editingPaymentMethod,
                                              account_number: e.target.value,
                                            })
                                          }
                                          placeholder={t(accountConfig.fieldPlaceholders.account_number)}
                                        />
                                      </div>
                                    </div>
                                    <div className="space-y-2">
                                      <Label htmlFor="editIban">
                                        {t("{label} (Optional)", { label: t(accountConfig.fieldLabels.iban) })}
                                      </Label>
                                      <Input
                                        id="editIban"
                                        value={editingPaymentMethod.iban || ""}
                                        onChange={(e) =>
                                          setEditingPaymentMethod({
                                            ...editingPaymentMethod,
                                            iban: e.target.value.toUpperCase(),
                                          })
                                        }
                                        placeholder={t(accountConfig.fieldPlaceholders.iban)}
                                      />
                                    </div>
                                    <div className="space-y-2">
                                      <Label htmlFor="editSwiftBic">
                                        {t("{label} (Optional)", { label: t(accountConfig.fieldLabels.swift_bic) })}
                                      </Label>
                                      <Input
                                        id="editSwiftBic"
                                        value={editingPaymentMethod.swift_bic || ""}
                                        onChange={(e) =>
                                          setEditingPaymentMethod({
                                            ...editingPaymentMethod,
                                            swift_bic: e.target.value.toUpperCase(),
                                          })
                                        }
                                        placeholder={t(accountConfig.fieldPlaceholders.swift_bic)}
                                      />
                                    </div>
                                  </>
                                )}

                                {/* EURO Account Fields */}
                                {accountConfig.accountType === "euro" && (
                                  <>
                                    <div className="space-y-2">
                                      <Label htmlFor="editIban">
                                        {t(accountConfig.fieldLabels.iban)} *
                                      </Label>
                                      <Input
                                        id="editIban"
                                        value={editingPaymentMethod.iban || ""}
                                        onChange={(e) =>
                                          setEditingPaymentMethod({
                                            ...editingPaymentMethod,
                                            iban: e.target.value.toUpperCase(),
                                          })
                                        }
                                        placeholder={t(accountConfig.fieldPlaceholders.iban)}
                                      />
                                    </div>
                                    <div className="space-y-2">
                                      <Label htmlFor="editSwiftBic">
                                        {t("{label} (Optional)", { label: t(accountConfig.fieldLabels.swift_bic) })}
                                      </Label>
                                      <Input
                                        id="editSwiftBic"
                                        value={editingPaymentMethod.swift_bic || ""}
                                        onChange={(e) =>
                                          setEditingPaymentMethod({
                                            ...editingPaymentMethod,
                                            swift_bic: e.target.value.toUpperCase(),
                                          })
                                        }
                                        placeholder={t(accountConfig.fieldPlaceholders.swift_bic)}
                                      />
                                    </div>
                                  </>
                                )}

                                {/* Generic Account Fields */}
                                {accountConfig.accountType === "generic" && (
                                  <div className="space-y-2">
                                    <Label htmlFor="editAccountNumber">
                                      {t(accountConfig.fieldLabels.account_number)} *
                                    </Label>
                                    <Input
                                      id="editAccountNumber"
                                      value={editingPaymentMethod.account_number || ""}
                                      onChange={(e) =>
                                        setEditingPaymentMethod({
                                          ...editingPaymentMethod,
                                          account_number: e.target.value,
                                        })
                                      }
                                      placeholder={t(accountConfig.fieldPlaceholders.account_number)}
                                    />
                                  </div>
                                )}
                              </>
                            )
                          })()}

                          {editingPaymentMethod.type === "qr_code" && (
                            <>
                              <div className="space-y-2">
                                <Label htmlFor="editQrCodeFile">{t("Upload QR Code *")}</Label>
                                <input
                                  type="file"
                                  ref={editFileInputRef}
                                  onChange={(e) => {
                                    const file = e.target.files?.[0]
                                    if (file) handleQrCodeFileSelect(file, true)
                                  }}
                                  accept=".svg,.png,.jpg,.jpeg,.pdf"
                                  className="hidden"
                                />
                                <div className="flex items-center gap-4">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => editFileInputRef.current?.click()}
                                    className="flex items-center gap-2"
                                  >
                                    <Upload className="h-4 w-4" />
                                    {editingQrCodeFile
                                      ? t("Change File")
                                      : editingPaymentMethod.qr_code_data
                                        ? t("Replace File")
                                        : t("Select File")}
                                  </Button>
                                  {editingQrCodeFile && (
                                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                      <span>{editingQrCodeFile.name}</span>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setEditingQrCodeFile(null)}
                                        className="h-6 w-6 p-0"
                                      >
                                        <X className="h-3 w-3" />
                                      </Button>
                                    </div>
                                  )}
                                  {!editingQrCodeFile && editingPaymentMethod.qr_code_data && (
                                    <span className="text-sm text-muted-foreground">{t("Current file uploaded")}</span>
                                  )}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                  {t("Supported formats: SVG, PNG, JPEG (Max 5MB)")}
                                </p>
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="editInstructions">{t("Instructions")}</Label>
                                <Textarea
                                  id="editInstructions"
                                  value={editingPaymentMethod.instructions || ""}
                                  onChange={(e) =>
                                    setEditingPaymentMethod({ ...editingPaymentMethod, instructions: e.target.value })
                                  }
                                  placeholder={t("Instructions for users on how to use this QR code")}
                                  rows={3}
                                />
                              </div>
                            </>
                          )}

                          {editingPaymentMethod.type === "stablecoin" && (
                            <>
                              <div className="space-y-2">
                                <Label htmlFor="editCryptoAsset">{t("Asset *")}</Label>
                                <Input
                                  id="editCryptoAsset"
                                  value={editingPaymentMethod.crypto_asset || ""}
                                  onChange={(e) =>
                                    setEditingPaymentMethod({
                                      ...editingPaymentMethod,
                                      crypto_asset: e.target.value,
                                    })
                                  }
                                  placeholder={t("e.g. USDC")}
                                />
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="editCryptoNetwork">{t("Network *")}</Label>
                                <Input
                                  id="editCryptoNetwork"
                                  value={editingPaymentMethod.crypto_network || ""}
                                  onChange={(e) =>
                                    setEditingPaymentMethod({
                                      ...editingPaymentMethod,
                                      crypto_network: e.target.value,
                                    })
                                  }
                                  placeholder={t("e.g. Solana, Ethereum")}
                                />
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="editWalletAddress">{t("Wallet address *")}</Label>
                                <Input
                                  id="editWalletAddress"
                                  value={editingPaymentMethod.wallet_address || ""}
                                  onChange={(e) =>
                                    setEditingPaymentMethod({
                                      ...editingPaymentMethod,
                                      wallet_address: e.target.value,
                                    })
                                  }
                                  placeholder={t("Deposit address")}
                                  className="font-mono text-sm"
                                />
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="editInstructionsStable">{t("Instructions")}</Label>
                                <Textarea
                                  id="editInstructionsStable"
                                  value={editingPaymentMethod.instructions || ""}
                                  onChange={(e) =>
                                    setEditingPaymentMethod({
                                      ...editingPaymentMethod,
                                      instructions: e.target.value,
                                    })
                                  }
                                  placeholder={t("Optional notes for users")}
                                  rows={3}
                                />
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {t("The app shows a QR code encoding this address so users can scan with a wallet.")}
                              </p>
                            </>
                          )}

                          {editingPaymentMethod.type === "mobile_money" && (
                            <>
                              <div className="space-y-2">
                                <Label htmlFor="editMobileMoneyName">{t("Name *")}</Label>
                                <Input
                                  id="editMobileMoneyName"
                                  value={editingPaymentMethod.account_name || ""}
                                  onChange={(e) =>
                                    setEditingPaymentMethod({
                                      ...editingPaymentMethod,
                                      account_name: e.target.value,
                                    })
                                  }
                                  placeholder={t("Account or business name")}
                                />
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="editMobileMoneyPhone">{t("Phone number *")}</Label>
                                <Input
                                  id="editMobileMoneyPhone"
                                  type="tel"
                                  value={editingPaymentMethod.account_number || ""}
                                  onChange={(e) =>
                                    setEditingPaymentMethod({
                                      ...editingPaymentMethod,
                                      account_number: e.target.value.replace(/\s/g, ""),
                                    })
                                  }
                                  placeholder={t("e.g. +234…")}
                                />
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="editInstructionsMobile">{t("Instructions")}</Label>
                                <Textarea
                                  id="editInstructionsMobile"
                                  value={editingPaymentMethod.instructions || ""}
                                  onChange={(e) =>
                                    setEditingPaymentMethod({
                                      ...editingPaymentMethod,
                                      instructions: e.target.value,
                                    })
                                  }
                                  placeholder={t("Optional instructions for mobile money")}
                                  rows={3}
                                />
                              </div>
                            </>
                          )}

                          <div className="flex items-center justify-between gap-3 border-y py-3">
                            <Label htmlFor="editIsDefault" className="text-sm font-semibold">{t("Default for {currency}", { currency: editingPaymentMethod.currency })}</Label>
                            <Switch
                              id="editIsDefault"
                              checked={editingPaymentMethod.is_default}
                              onCheckedChange={(checked) => setEditingPaymentMethod({ ...editingPaymentMethod, is_default: checked })}
                            />
                          </div>

                          {"reference_format" in editingPaymentMethod ? (
                            <>
                              {LIVE_REGIONS.map((code) => {
                                const on = !editingPaymentMethod.regions || editingPaymentMethod.regions.includes(code)
                                return (
                                  <div key={code} className="flex items-center justify-between gap-3 border-b pb-3">
                                    <Label htmlFor={`editRegion-${code}`} className="flex items-center gap-2 text-sm font-semibold">
                                      <img src={`/flags/${code.toLowerCase()}.svg`} alt="" className="size-4 rounded-full object-cover" />
                                      {t("Available in {country}", { country: localCountryName(code, REGION_NAMES[code] ?? code) })}
                                    </Label>
                                    <Switch id={`editRegion-${code}`} checked={on} onCheckedChange={(checked) => {
                                      const next = LIVE_REGIONS.filter((r) => (r === code ? checked : !editingPaymentMethod.regions || editingPaymentMethod.regions.includes(r)))
                                      setEditingPaymentMethod({ ...editingPaymentMethod, regions: next.length === LIVE_REGIONS.length ? null : next })
                                    }} />
                                  </div>
                                )
                              })}
                              {editingPaymentMethod.provider !== "bitbanker" ? (
                                <div className="space-y-2">
                                  <Label htmlFor="editReference">{t("Reference format")}</Label>
                                  <Input id="editReference" className="font-mono" maxLength={60} placeholder="CT-{order}" value={editingPaymentMethod.reference_format ?? ""} onChange={(e) => setEditingPaymentMethod({ ...editingPaymentMethod, reference_format: e.target.value })} />
                                  <p className="text-xs text-muted-foreground">{t("{order} becomes the order number. The app takes online payments only today, so customers do not see this yet.", { order: "{order}" })}</p>
                                </div>
                              ) : null}
                            </>
                          ) : null}

                          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("Setup")}</h3>

                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label htmlFor="editCurrency">{t("Currency *")}</Label>
                              <Select
                                value={editingPaymentMethod.currency}
                                onValueChange={(value) =>
                                  setEditingPaymentMethod({ ...editingPaymentMethod, currency: value })
                                }
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder={t("Select currency")} />
                                </SelectTrigger>
                                <SelectContent>
                                  {currencies
                                    .filter((c) => c.status === "active")
                                    .map((currency) => (
                                      <SelectItem key={currency.code} value={currency.code}>
                                        <div className="flex items-center gap-3">
                                          <div dangerouslySetInnerHTML={{ __html: currency.flag_svg }} />
                                          <div className="font-medium">
                                            {currency.code} - {currency.name}
                                          </div>
                                        </div>
                                      </SelectItem>
                                    ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="editType">{t("Type *")}</Label>
                              <Select
                                value={editingPaymentMethod.type}
                                onValueChange={(value) =>
                                  setEditingPaymentMethod({ ...editingPaymentMethod, type: value })
                                }
                              >
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="bank_account">
                                    <div className="flex items-center gap-2">
                                      <Building2 className="h-4 w-4" />
                                      {t("Bank Account")}
                                    </div>
                                  </SelectItem>
                                  <SelectItem value="qr_code">
                                    <div className="flex items-center gap-2">
                                      <QrCode className="h-4 w-4" />
                                      {t("QR Code")}
                                    </div>
                                  </SelectItem>
                                  <SelectItem value="stablecoin">
                                    <div className="flex items-center gap-2">
                                      <Coins className="h-4 w-4" />
                                      {t("Stablecoin")}
                                    </div>
                                  </SelectItem>
                                  <SelectItem value="mobile_money">
                                    <div className="flex items-center gap-2">
                                      <Smartphone className="h-4 w-4" />
                                      {t("Mobile money")}
                                    </div>
                                  </SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="editProvider">{t("Provider")}</Label>
                            <Select
                              value={editingPaymentMethod.provider || "manual"}
                              onValueChange={(value) =>
                                setEditingPaymentMethod({ ...editingPaymentMethod, provider: value })
                              }
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="manual">{t("Manual")}</SelectItem>
                                <SelectItem value="bitbanker">{t("Bitbanker SBP")}</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          </div>
                      )}
                  </Sheet>
            <p className="text-sm text-muted-foreground">{paymentView === "in" ? t("Where customers pay in each currency. The default is shown first.") : t("How recipients are paid in each currency. Change these under Rates and fees.")}</p>
            {paymentView === "out" ? <PayoutWays currencies={currencies} /> : (
            <Card className="gap-0 overflow-hidden py-0">
              <CardContent className="px-0">
                {paymentMethods.length === 0 ? (
                  <EmptyState
                    icon={CreditCard}
                    title={t("No payment methods yet")}
                    hint={t("Add a payment method so customers can pay for transfers.")}
                    action={canRates ? (
                      <Button className="h-10" onClick={() => setIsAddPaymentMethodOpen(true)}>
                        <Plus className="h-4 w-4" aria-hidden />
                        {t("Add payment method")}
                      </Button>
                    ) : undefined}
                  />
                ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("Method")}</TableHead>
                      <TableHead>{t("Rail")}</TableHead>
                      <TableHead>{t("Currency")}</TableHead>
                      <TableHead>{t("Default##method")}</TableHead>
                      <TableHead>{t("Status")}</TableHead>
                      <TableHead className="text-right">{t("Actions")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paymentMethods.map((method) => (
                      <RecordRow key={method.id} data-state={isEditPaymentMethodOpen && editingPaymentMethod?.id === method.id ? "selected" : undefined} onOpen={() => handleEditClick(method)}>
                        <TableCell>
                          <div className="font-medium">{method.name} · {method.currency}</div>
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            {getPaymentMethodIcon(method.type)}
                            <span className={intlLocale() === "ru-RU" ? undefined : "capitalize"}>{t(METHOD_TYPE_LABELS[method.type] ?? method.type.replace(/_/g, " "))}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">{method.provider === "bitbanker" ? t("Online") : t("Manual")}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2 [&_svg]:h-4 [&_svg]:w-6">
                            {getCurrencyFlag(method.currency)}
                            <span>{method.currency}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {method.is_default && <Badge className="bg-primary-tint text-primary-text">{t("Default##method")}</Badge>}
                        </TableCell>
                        <TableCell>
                          <StatusPill status={method.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          {canRates ? <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="size-10" aria-label={t("Actions for {name}", { name: method.name })}>
                                <MoreHorizontal className="h-4 w-4" aria-hidden />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => handleEditClick(method)}>
                                <Edit className="h-4 w-4 mr-2" />
                                {t("Edit")}
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleTogglePaymentMethodStatus(method.id)}>
                                {method.status === "active" ? t("Disable") : t("Enable")}
                              </DropdownMenuItem>
                              {method.status === "active" && !method.is_default && (
                                <DropdownMenuItem onClick={() => handleSetDefaultPaymentMethod(method.id)}>
                                  {t("Make default")}
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem
                                onClick={() => setDeletingMethod(method)}
                                className="text-destructive-text"
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                {t("Delete")}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu> : null}
                        </TableCell>
                      </RecordRow>
                    ))}
                  </TableBody>
                </Table>
                )}
              </CardContent>
            </Card>
            )}
            </div>
          </TabsContent>


          <AlertDialog open={!!deletingMethod} onOpenChange={(o) => { if (!o) setDeletingMethod(null) }}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("Delete this payment method?")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {deletingMethod ? t("{name} ({currency}) will stop being offered to customers.", { name: deletingMethod.name, currency: deletingMethod.currency }) : ""}{" "}
                  {t("This cannot be undone.")}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => {
                    const id = deletingMethod?.id
                    setDeletingMethod(null)
                    if (id) void handleDeletePaymentMethod(id)
                  }}
                >
                  {t("Delete payment method")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {/* Security Settings */}
          <TabsContent value="security">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <CardTitle>{t("Security settings")}</CardTitle>
                    <CardDescription>{t("Sign-in limits for everyone who uses Office and the apps.")}</CardDescription>
                  </div>
                  {!isEditingSecuritySettings && (
                    <Button
                      variant="outline"
                      onClick={() => setIsEditingSecuritySettings(true)}
                      className="h-10"
                    >
                      <Edit className="h-4 w-4" aria-hidden />
                      {t("Edit settings")}
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="sessionTimeout">{t("Session timeout (minutes)")}</Label>
                    <Input
                      id="sessionTimeout"
                      type="number"
                      value={securitySettings.sessionTimeout}
                      onChange={(e) => handleSecuritySettingsChange("sessionTimeout", Number(e.target.value))}
                      disabled={!isEditingSecuritySettings}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="passwordLength">{t("Password minimum length")}</Label>
                    <Input
                      id="passwordLength"
                      type="number"
                      value={securitySettings.passwordMinLength}
                      onChange={(e) => handleSecuritySettingsChange("passwordMinLength", Number(e.target.value))}
                      disabled={!isEditingSecuritySettings}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="maxAttempts">{t("Max login attempts")}</Label>
                    <Input
                      id="maxAttempts"
                      type="number"
                      value={securitySettings.maxLoginAttempts}
                      onChange={(e) => handleSecuritySettingsChange("maxLoginAttempts", Number(e.target.value))}
                      disabled={!isEditingSecuritySettings}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lockoutDuration">{t("Account lockout duration (minutes)")}</Label>
                    <Input
                      id="lockoutDuration"
                      type="number"
                      value={securitySettings.accountLockoutDuration}
                      onChange={(e) => handleSecuritySettingsChange("accountLockoutDuration", Number(e.target.value))}
                      disabled={!isEditingSecuritySettings}
                    />
                  </div>
                </div>

                {isEditingSecuritySettings && (
                  <div className="flex justify-end gap-2 border-t pt-4">
                    <Button
                      variant="outline"
                      onClick={handleCancelSecuritySettings}
                      className="h-10"
                      disabled={saving}
                    >
                      {t("Cancel")}
                    </Button>
                    <Button
                      onClick={handleSaveSecuritySettings}
                      disabled={saving}
                      className="h-10"
                    >
                      <Save className="h-4 w-4" aria-hidden />
                      {saving ? t("Saving…") : t("Save security settings")}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="referrals">
            <Card>
              <CardHeader>
                <CardTitle>{t("Referral program")}</CardTitle>
                <CardDescription>{t("Rewards for customers who bring new senders. Changes apply after you save.")}</CardDescription>
              </CardHeader>
              <TooltipProvider delayDuration={200}>
                <CardContent className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="referral-active">{t("Program active")}</Label>
                      <p className="text-sm text-muted-foreground">{t("When off, no new referral rewards are granted.")}</p>
                    </div>
                    <Switch
                      id="referral-active"
                    checked={referralProgram.program_active}
                    onCheckedChange={(checked) => setReferralProgram((p) => ({ ...p, program_active: checked }))}
                  />
                </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        <Label>{t("Policy currency")}</Label>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-neutral-surface hover:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                              aria-label={t(REFERRAL_HELP_POLICY_CURRENCY)}
                            >
                              <Info className="h-3.5 w-3.5" aria-hidden />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-sm">
                            {t(REFERRAL_HELP_POLICY_CURRENCY)}
                          </TooltipContent>
                        </Tooltip>
                      </div>
                      <Select
                        value={referralProgram.policy_currency}
                      onValueChange={(value) => setReferralProgram((p) => ({ ...p, policy_currency: value }))}
                    >
                      <SelectTrigger className="w-full md:max-w-md">
                        <SelectValue placeholder={t("Select policy currency")} />
                      </SelectTrigger>
                      <SelectContent>
                        {referralProgram.policy_currency &&
                          !currencies.some(
                            (c) => c.code === referralProgram.policy_currency && c.status === "active",
                          ) && (
                            <SelectItem value={referralProgram.policy_currency}>
                              {t("{code} (not in active list)", { code: referralProgram.policy_currency })}
                            </SelectItem>
                          )}
                        {currencies
                          .filter((c) => c.status === "active")
                          .map((currency) => (
                            <SelectItem key={currency.code} value={currency.code}>
                              <div className="flex items-center gap-3">
                                <div dangerouslySetInnerHTML={{ __html: currency.flag_svg }} />
                                <div className="font-medium">{currency.code}</div>
                              </div>
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>{t("Reward mode")}</Label>
                    <Select
                      value={referralProgram.mode}
                      onValueChange={(v) =>
                        setReferralProgram((p) => ({
                          ...p,
                          mode: v === "tier" ? "tier" : v === "percent" ? "percent" : "threshold",
                        }))
                      }
                    >
                      <SelectTrigger className="w-full md:max-w-md">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="threshold">
                          {t("Threshold — one-time reward when cumulative sends cross a total")}
                        </SelectItem>
                        <SelectItem value="percent">
                          {t("Percent — flat rate on each completed send (within per-referral window)")}
                        </SelectItem>
                        <SelectItem value="tier">
                          {t("Tier — commission rate by qualified referees in the current calendar quarter")}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {referralProgram.mode === "threshold" ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>{t("Total send threshold ({currency})", { currency: referralProgram.policy_currency })}</Label>
                      <p className="text-xs text-muted-foreground">
                        {t("When a referee's lifetime completed send volume (in policy currency) reaches this amount, the referrer gets the reward once.")}
                      </p>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        value={referralProgram.threshold_send_amount}
                        onChange={(e) =>
                          setReferralProgram((p) => ({ ...p, threshold_send_amount: Number(e.target.value) }))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>{t("Reward amount ({currency})", { currency: referralProgram.policy_currency })}</Label>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        value={referralProgram.reward_amount}
                        onChange={(e) =>
                          setReferralProgram((p) => ({ ...p, reward_amount: Number(e.target.value) }))
                        }
                      />
                    </div>
                  </div>
                ) : referralProgram.mode === "percent" ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        <Label>{t("Percent of each completed send")}</Label>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-neutral-surface hover:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                              aria-label={t(REFERRAL_HELP_PERCENT_OF_SEND)}
                            >
                              <Info className="h-3.5 w-3.5" aria-hidden />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-sm">
                            {t(REFERRAL_HELP_PERCENT_OF_SEND)}
                          </TooltipContent>
                        </Tooltip>
                      </div>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        value={referralProgram.percent_of_send * 100}
                        onChange={(e) =>
                          setReferralProgram((p) => ({
                            ...p,
                            percent_of_send: Number(e.target.value) / 100,
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        <Label>{t("Duration")}</Label>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-neutral-surface hover:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                              aria-label={t(REFERRAL_HELP_DURATION)}
                            >
                              <Info className="h-3.5 w-3.5" aria-hidden />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-sm">
                            {t(REFERRAL_HELP_DURATION)}
                          </TooltipContent>
                        </Tooltip>
                      </div>
                      <Select
                        value={String(referralProgram.percent_reward_duration_months)}
                        onValueChange={(v) =>
                          setReferralProgram((p) => ({
                            ...p,
                            percent_reward_duration_months: Number(v) as 3 | 6 | 8 | 12,
                          }))
                        }
                      >
                        <SelectTrigger className="w-full md:max-w-md">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {REFERRAL_PERCENT_DURATION_OPTIONS.map((m) => (
                            <SelectItem key={m} value={String(m)}>
                              {tn(m, "{n} month", "{n} months")}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div className="flex items-center gap-1.5">
                        <Label>{t("Commission tiers")}</Label>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-neutral-surface hover:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                              aria-label={t(REFERRAL_HELP_COMMISSION_TIERS)}
                            >
                              <Info className="h-3.5 w-3.5" aria-hidden />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-sm">
                            {t(REFERRAL_HELP_COMMISSION_TIERS)}
                          </TooltipContent>
                        </Tooltip>
                      </div>
                      {referralProgram.percent_tiers.map((row, i) => (
                        <div key={i} className="flex flex-wrap items-end gap-2">
                          <div className="space-y-1 flex-1 min-w-[8rem]">
                            <Label className="text-xs">{t("Qualified referees up to (this quarter)")}</Label>
                            <Input
                              type="number"
                              min={0}
                              step={1}
                              value={row.min_qualified_referees_in_quarter}
                              onChange={(e) =>
                                setReferralProgram((p) => {
                                  const next = [...p.percent_tiers]
                                  next[i] = {
                                    ...next[i],
                                    min_qualified_referees_in_quarter: Math.max(
                                      1,
                                      Math.floor(Number(e.target.value) || 0),
                                    ),
                                  }
                                  return { ...p, percent_tiers: next }
                                })
                              }
                            />
                          </div>
                          <div className="space-y-1 flex-1 min-w-[8rem]">
                            <Label className="text-xs">{t("Percent (%)")}</Label>
                            <Input
                              type="number"
                              min={0}
                              step="0.01"
                              value={row.percent_of_send * 100}
                              onChange={(e) =>
                                setReferralProgram((p) => {
                                  const next = [...p.percent_tiers]
                                  next[i] = {
                                    ...next[i],
                                    percent_of_send: Number(e.target.value) / 100,
                                  }
                                  return { ...p, percent_tiers: next }
                                })
                              }
                            />
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="shrink-0"
                            disabled={referralProgram.percent_tiers.length <= 1}
                            onClick={() =>
                              setReferralProgram((p) => ({
                                ...p,
                                percent_tiers: p.percent_tiers.filter((_, j) => j !== i),
                              }))
                            }
                            aria-label={t("Remove tier")}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setReferralProgram((p) => ({
                            ...p,
                            percent_tiers: [
                              ...p.percent_tiers,
                              {
                                min_qualified_referees_in_quarter:
                                  (p.percent_tiers[p.percent_tiers.length - 1]
                                    ?.min_qualified_referees_in_quarter ?? 0) + 5,
                                percent_of_send: 0.005,
                              },
                            ],
                          }))
                        }
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        {t("Add tier")}
                      </Button>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        <Label>{t("Duration")}</Label>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-neutral-surface hover:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                              aria-label={t(REFERRAL_HELP_DURATION)}
                            >
                              <Info className="h-3.5 w-3.5" aria-hidden />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-sm">
                            {t(REFERRAL_HELP_DURATION)}
                          </TooltipContent>
                        </Tooltip>
                      </div>
                      <Select
                        value={String(referralProgram.percent_reward_duration_months)}
                        onValueChange={(v) =>
                          setReferralProgram((p) => ({
                            ...p,
                            percent_reward_duration_months: Number(v) as 3 | 6 | 8 | 12,
                          }))
                        }
                      >
                        <SelectTrigger className="w-full md:max-w-md">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {REFERRAL_PERCENT_DURATION_OPTIONS.map((m) => (
                            <SelectItem key={m} value={String(m)}>
                              {tn(m, "{n} month", "{n} months")}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}

                <div className="flex justify-end border-t pt-4">
                  <Button onClick={handleSaveReferralProgram} disabled={saving} className="h-10">
                    <Save className="h-4 w-4" aria-hidden />
                    {saving ? t("Saving…") : t("Save referral program")}
                  </Button>
                </div>
              </CardContent>
              </TooltipProvider>
            </Card>
          </TabsContent>

          <TabsContent value="hubServices">
            <HubServiceLinesManager
              lines={hubServiceLines}
              onReload={loadHubServiceLines}
              settingsBootComplete={initialSettingsLoadComplete}
            />
          </TabsContent>

          <TabsContent value="sellerGuides">
            <SellerGuidesManager />
          </TabsContent>

          <TabsContent value="admin">
            <OfficeAdminUsersPanel
              settingsBootComplete={initialSettingsLoadComplete}
              adminUsers={adminUsers}
              onReloadAdminUsers={loadAdminUsers}
            />
          </TabsContent>
        </Tabs>
      </div>
    </>
  )
}
