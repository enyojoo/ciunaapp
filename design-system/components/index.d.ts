// Ciuna reference components (window.Ciuna). Documentation, not type-checked.
export type Tone = 'success' | 'warning' | 'destructive' | 'neutral';
export type Line = 'food' | 'mart' | 'send' | 'experts' | 'move' | 'home';
export interface ButtonProps { variant?: 'primary' | 'ink' | 'secondary' | 'quiet' | 'ghost' | 'danger' | 'danger-quiet'; size?: 'sm' | 'md' | 'lg'; icon?: string; iconAfter?: string; block?: boolean; disabled?: boolean; onClick?: () => void; }
export interface ChipProps { selected?: boolean; icon?: string; flag?: string; count?: number; onClick?: () => void; }
export interface StatusBadgeProps { tone?: Tone; plain?: boolean; label?: string; }
export interface AmountProps { value: number; currency?: 'RUB' | 'USD' | 'EUR' | 'KZT' | 'UZS' | 'NGN' | 'GHS' | 'CNY' | 'AED'; locale?: 'en' | 'ru' | 'kk' | 'uz'; size?: 'md' | 'lg' | 'xl' | 'hero'; cents?: boolean | 'always'; tone?: 'success' | 'danger' | 'muted'; }
export interface FieldProps { label?: string; value?: string; placeholder?: string; prefix?: string; suffix?: unknown; icon?: string; hint?: string; error?: string; }
export interface ListRowProps { title: string; meta?: string; icon?: string; line?: Line; lead?: unknown; value?: string; badge?: unknown; trail?: unknown; chevron?: boolean; danger?: boolean; }
export interface ServiceTileProps { line: Line; icon: string; title: string; sub: string; soon?: string; }
export interface SheetProps { title?: string; }
/** Office: a record opened from a table row, sliding in from the right over the page. */
export interface DrawerProps { label?: string; }
export interface StickyBarProps { note?: string; floating?: boolean; lead?: unknown; }
export interface PaymentMethodRowProps { title: string; meta?: string; icon?: string; fee?: string; selected?: boolean; }
export interface ProductCardProps { price: number; was?: number; currency?: string; title: string; vendor?: string; qty?: number; line?: Line; icon?: string; }
export interface StoreCardProps { name: string; meta: string; promo?: string; verified?: boolean; line?: Line; icon?: string; }
export interface ExpertCardProps { name: string; role: string; meta: string; next?: string; verified?: boolean; }
export interface OrderTimelineProps { steps: { title: string; meta?: string; state?: 'done' | 'now' | 'todo' }[]; compact?: boolean; }
export interface TableProps { cols: { key: string; label: string; num?: boolean }[]; rows: Record<string, unknown>[]; active?: number; }
