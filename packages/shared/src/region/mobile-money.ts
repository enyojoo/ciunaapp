/**
 * Mobile money networks by currency. A recipient paid this way is stored as bank name = network and account number =
 * phone number, so every screen that shows a recipient (and the team sending the payout) reads it without extra fields.
 */
export const MOBILE_MONEY: Record<string, { dial: string; networks: string[] }> = {
  KES: { dial: "+254", networks: ["M-Pesa", "Airtel Money"] },
  GHS: { dial: "+233", networks: ["MTN MoMo", "Telecel Cash", "AT Money"] },
  UGX: { dial: "+256", networks: ["MTN MoMo", "Airtel Money"] },
  TZS: { dial: "+255", networks: ["M-Pesa", "Mixx by Yas", "Airtel Money", "HaloPesa"] },
  RWF: { dial: "+250", networks: ["MTN MoMo", "Airtel Money"] },
  ZMW: { dial: "+260", networks: ["MTN MoMo", "Airtel Money"] },
  XOF: { dial: "+", networks: ["Orange Money", "MTN MoMo", "Wave", "Moov Money"] },
  XAF: { dial: "+", networks: ["Orange Money", "MTN MoMo"] },
}

export function isMobileMoneyNetwork(currency: string, name: string): boolean {
  return MOBILE_MONEY[currency]?.networks.includes(name) ?? false
}

/** A phone number with its country code: 9 to 15 digits. */
export function isMobileMoneyNumber(value: string): boolean {
  return /^\+[0-9 ]+$/.test(value.trim()) && /^[0-9]{9,15}$/.test(value.replace(/\D/g, ""))
}
