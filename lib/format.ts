import type { OrderStatus, PieceKind, PieceStatus } from './types'

export const PIECE_STATUSES: { value: PieceStatus; label: string }[] = [
  { value: 'available', label: 'Available' },
  { value: 'reserved', label: 'Reserved' },
  { value: 'sold', label: 'Sold' },
  { value: 'not_for_sale', label: 'Not for sale' },
]

export const ORDER_STATUSES: { value: OrderStatus; label: string }[] = [
  { value: 'awaiting_payment', label: 'Awaiting payment' },
  { value: 'paid', label: 'Paid' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'cancelled', label: 'Cancelled' },
]

export const MESSAGE_STATUSES = ['New', 'Replied', 'Archived'] as const
export const COMMISSION_STATUSES = [
  'New',
  'In discussion',
  'Quoted',
  'Deposit received',
  'In progress',
  'Completed',
  'Declined',
] as const

export const MESSAGE_TOPICS = [
  'Question about a piece',
  'Purchase or shipping',
  'Prints, licensing or wholesale',
  'Press or collaboration',
  'Something else',
] as const

export const PROJECT_TYPES = [
  'Landscape or scene',
  'Floral or botanical',
  'Home or place',
  'Pet portrait',
  'Gift or special occasion',
  'Custom card set',
  'Something else',
] as const

export const BUDGETS = ['Under $100', '$100 to $250', '$250 to $500', '$500 or more', 'Not sure yet'] as const

export const ACCENT_PRESETS = [
  { value: '#a65d7a', label: 'Dusty rose' },
  { value: '#4f7a5c', label: 'Sage green' },
  { value: '#4a6b8f', label: 'Slate blue' },
  { value: '#7a5a8c', label: 'Plum' },
] as const

const HEX = /^#[0-9a-f]{6}$/i

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

/**
 * The accent is the background of white button text (and the color of prices on white cards), so a
 * custom color must reach WCAG AA (4.5:1) against white. The four presets all do.
 */
export function isAccessibleAccent(v: string): boolean {
  return HEX.test(v) && contrastRatio(v, '#ffffff') >= 4.5
}

/** A bare host name such as neelyart.com (for analytics). */
export function isHostname(v: string): boolean {
  return /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(v)
}

export function statusLabel(s: PieceStatus): string {
  return PIECE_STATUSES.find((x) => x.value === s)?.label ?? s
}

export function orderStatusLabel(s: OrderStatus): string {
  return ORDER_STATUSES.find((x) => x.value === s)?.label ?? s
}

export function kindLabel(k: PieceKind): string {
  return k === 'card' ? 'Card' : 'Watercolor'
}

/** "$120" or "$12.50"; empty for no price. */
export function formatPrice(cents: number | null | undefined): string {
  if (!cents || cents <= 0) return ''
  const dollars = cents / 100
  return '$' + (Number.isInteger(dollars) ? String(dollars) : dollars.toFixed(2))
}

/** Parse a dollar amount typed by the owner ("85", "85.50", "$85") into cents, or null. */
export function parsePriceToCents(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null
  const s = String(input).replace(/[$,\s]/g, '')
  if (s === '') return null
  const n = Number(s)
  if (!Number.isFinite(n) || n < 0) return null
  return Math.round(n * 100)
}

export function centsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return ''
  const d = cents / 100
  return Number.isInteger(d) ? String(d) : d.toFixed(2)
}

/** Only http(s) links are ever rendered. */
export function safeUrl(u: string | null | undefined): string {
  return /^https?:\/\/[^\s]+$/i.test((u ?? '').trim()) ? (u ?? '').trim() : ''
}

/** Split text into paragraphs on blank lines. */
export function paragraphs(text: string | null | undefined): string[][] {
  return String(text ?? '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => p.split('\n'))
}

/** True while a value is still one of the development placeholders. */
export function isPlaceholderContact(v: string | null | undefined): boolean {
  const s = (v ?? '').trim()
  return s === '' || /example\.(com|org|net)\s*$/i.test(s) || /^\(555\)/.test(s)
}

export function zelleMemo(title: string, code: string): string {
  return `Neely - ${title} (${code})`
}

export function slugify(title: string): string {
  const s = title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '')
  return s || 'piece'
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function pieceHref(p: { kind: PieceKind; slug: string }): string {
  return `/${p.kind === 'card' ? 'cards' : 'gallery'}/${p.slug}`
}
