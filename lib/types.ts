export type PieceKind = 'watercolor' | 'card'
export type PieceStatus = 'available' | 'reserved' | 'sold' | 'not_for_sale'
export type OrderStatus = 'awaiting_payment' | 'paid' | 'shipped' | 'cancelled'
export type InquiryType = 'message' | 'commission'

export interface Piece {
  id: string
  slug: string
  kind: PieceKind
  title: string
  description: string
  subject: string
  size: string
  year: string
  price_cents: number | null
  status: PieceStatus
  alt_text: string
  image_path: string
  image_width: number
  image_height: number
  original_path: string | null
  featured: boolean
  published: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

/** The fields public pages need. Drafts and private paths never reach the browser. */
export type PublicPiece = Pick<
  Piece,
  | 'id'
  | 'slug'
  | 'kind'
  | 'title'
  | 'description'
  | 'subject'
  | 'size'
  | 'year'
  | 'price_cents'
  | 'status'
  | 'alt_text'
  | 'image_path'
  | 'image_width'
  | 'image_height'
  | 'featured'
>

export interface Order {
  id: string
  code: string
  piece_id: string | null
  piece_title: string
  amount_cents: number
  buyer_name: string
  buyer_email: string
  note: string
  status: OrderStatus
  created_at: string
}

export interface Inquiry {
  id: string
  type: InquiryType
  name: string
  email: string
  phone: string
  topic: string
  project_type: string
  size: string
  budget: string
  needed_by: string | null
  message: string
  reference_image_path: string | null
  status: string
  notes: string
  created_at: string
}

export interface StoredImage {
  path: string
  width: number
  height: number
}

export interface SiteSettings {
  name: string
  tagline: string
  heroTitle: string
  heroText: string
  aboutTitle: string
  aboutBody: string
  aboutImg: StoredImage | null
  /** Optional logo image shown instead of the typographic site name. */
  logoImg: StoredImage | null
  contact: {
    email: string
    phone: string
    location: string
    hours: string
    response: string
    instagram: string
    facebook: string
    pinterest: string
  }
  banner: { on: boolean; text: string }
  footer: string
  /** Public address once a domain is connected; falls back to NEXT_PUBLIC_SITE_URL. */
  siteUrl: string
  pages: { galleryTitle: string; galleryLead: string; cardsNav: string; cardsTitle: string; cardsLead: string }
  shipping: { text: string }
  newsletter: { on: boolean; title: string; text: string }
  analytics: { plausible: string }
  theme: { accent: string; anim: boolean; botanical: boolean }
  show: { cards: boolean; commissions: boolean }
  comm: {
    open: boolean
    deposit: string
    lead: string
    intro: string
    sizes: { size: string; from: string }[]
    terms: string
  }
}

export interface PrivateSettings {
  zelle: { on: boolean; name: string; contact: string }
  /** Notification address and reply-to for buyer emails; fall back to NOTIFY_EMAIL. */
  email: { notify: string; replyTo: string }
}

export interface Member {
  user_id: string
  email: string
  created_at: string
  last_sign_in_at: string | null
}

export interface Subscriber {
  id: string
  email: string
  created_at: string
}

export interface EmailLogEntry {
  id: string
  created_at: string
  kind: string
  to_address: string
  subject: string
  status: 'sent' | 'logged' | 'failed'
  error: string | null
}
