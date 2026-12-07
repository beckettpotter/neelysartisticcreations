import { z } from 'zod'
import { isAccessibleAccent, isHostname } from './format'

const text = (max: number) => z.string().max(max)
const link = z
  .string()
  .max(500)
  .refine((v) => v === '' || /^https?:\/\/\S+$/i.test(v), 'Links must start with https://')

const storedImage = z.object({ path: z.string().max(300), width: z.number().int(), height: z.number().int() }).nullable()
const email = z.string().trim().max(254).refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Please enter a valid email address.')

export const siteSettingsSchema = z.object({
  name: text(120).min(1, 'The site name cannot be empty.'),
  tagline: text(200),
  heroTitle: text(200),
  heroText: text(1000),
  aboutTitle: text(200),
  aboutBody: text(20000),
  aboutImg: storedImage,
  logoImg: storedImage,
  contact: z.object({
    email: z.string().max(254).refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Please enter a valid email address.'),
    phone: text(60),
    location: text(200),
    hours: text(200),
    response: text(100),
    instagram: link,
    facebook: link,
    pinterest: link,
  }),
  banner: z.object({ on: z.boolean(), text: text(300) }),
  footer: text(500),
  siteUrl: z
    .string()
    .trim()
    .max(200)
    .refine((v) => v === '' || /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(v), 'Enter the address like https://www.example.com (https, no slash at the end).'),
  pages: z.object({
    galleryTitle: text(120).min(1, 'The page title cannot be empty.'),
    galleryLead: text(500),
    cardsNav: text(30).min(1, 'The menu label cannot be empty.'),
    cardsTitle: text(120).min(1, 'The page title cannot be empty.'),
    cardsLead: text(500),
  }),
  shipping: z.object({ text: text(1000) }),
  newsletter: z.object({ on: z.boolean(), title: text(120), text: text(500) }),
  analytics: z.object({
    plausible: z
      .string()
      .trim()
      .toLowerCase()
      .max(253)
      .refine((v) => v === '' || isHostname(v), 'Enter just the domain, like neelyart.com.'),
  }),
  theme: z.object({
    accent: z.string().refine(isAccessibleAccent, 'Choose a darker color (it must be readable as white text and as text on the page, contrast 4.5:1).'),
    anim: z.boolean(),
    botanical: z.boolean(),
  }),
  show: z.object({ cards: z.boolean(), commissions: z.boolean() }),
  comm: z.object({
    open: z.boolean(),
    deposit: z.string().regex(/^(100|[1-9]?\d)?$/, 'Deposit must be a whole number from 0 to 100.'),
    lead: text(100),
    intro: text(2000),
    sizes: z
      .array(z.object({ size: text(60).min(1, 'Each size needs a name.'), from: z.string().regex(/^\d{0,6}(\.\d{1,2})?$/, 'Prices must be numbers.') }))
      .max(20),
    terms: text(10000),
  }),
})

export const zelleSchema = z.object({
  on: z.boolean(),
  name: text(100),
  contact: z.string().trim().max(254),
})

export const emailSettingsSchema = z.object({ notify: email, replyTo: email })

const IMAGE_PATHS = new Set(['aboutImg', 'logoImg'])

/** Paths the studio may set one at a time (every leaf of the settings except the images). */
export function isEditablePath(path: string): boolean {
  const parts = path.split('.')
  if (parts.some((p) => !/^[a-zA-Z]+$/.test(p))) return false
  if (IMAGE_PATHS.has(parts[0])) return false
  let shape: z.ZodType = siteSettingsSchema
  for (const p of parts) {
    if (!(shape instanceof z.ZodObject)) return false
    const next = (shape.shape as Record<string, z.ZodType>)[p]
    if (!next) return false
    shape = next
  }
  return true
}
