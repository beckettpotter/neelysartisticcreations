'use server'
import { randomBytes, randomUUID } from 'node:crypto'
import { updateTag } from 'next/cache'
import { z } from 'zod'
import { NotAuthorizedError, requireAdmin } from '@/lib/auth'
import { notifyAddress, sendEmail } from '@/lib/email'
import { MAX_ORIGINAL_BYTES, processUpload, sniffImageType, UnreadableImageError } from '@/lib/images'
import { storePieceImage, uniqueSlug } from '@/lib/pieces-admin'
import { mergeSettings, PRIVATE_DEFAULTS, SITE_DEFAULTS } from '@/lib/settings-defaults'
import { emailSettingsSchema, isEditablePath, siteSettingsSchema, zelleSchema } from '@/lib/settings-schema'
import { adminClient } from '@/lib/supabase/admin'
import { BUCKET_ORIGINALS, BUCKET_PUBLIC, BUCKET_REFERENCES, downloadObject, newVersion, removeFolder, removeObject, uploadProcessed } from '@/lib/storage'
import { COMMISSION_STATUSES, MESSAGE_STATUSES, parsePriceToCents } from '@/lib/format'
import type { PrivateSettings, SiteSettings } from '@/lib/types'

export type Result<T = void> = { ok: true; data?: T } | { ok: false; error: string }

async function guard<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() }
  } catch (e) {
    if (e instanceof NotAuthorizedError) return { ok: false, error: 'Your session has ended. Please sign in again.' }
    if (e instanceof UserError || e instanceof UnreadableImageError) return { ok: false, error: e.message }
    if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? 'Invalid value.' }
    console.error('studio action failed', e)
    return { ok: false, error: 'Something went wrong. Please try again.' }
  }
}

class UserError extends Error {}

// ---------------------------------------------------------------------------
// Site settings
// ---------------------------------------------------------------------------
async function loadSite(db: Awaited<ReturnType<typeof requireAdmin>>['supabase']): Promise<SiteSettings> {
  const { data, error } = await db.from('site_settings').select('data').eq('id', 1).single()
  if (error) throw new Error(error.message)
  return mergeSettings(SITE_DEFAULTS, data.data)
}

async function saveSite(db: Awaited<ReturnType<typeof requireAdmin>>['supabase'], s: SiteSettings) {
  const valid = siteSettingsSchema.parse(s)
  const { error } = await db.from('site_settings').update({ data: valid }).eq('id', 1)
  if (error) throw new Error(error.message)
  updateTag('settings')
}

/** Set one value, such as "contact.email" or "comm.open". */
export async function saveSiteSetting(path: string, value: unknown): Promise<Result> {
  return guard(async () => {
    const { supabase } = await requireAdmin()
    if (!isEditablePath(path)) throw new UserError('That setting cannot be changed.')
    const s = await loadSite(supabase)
    const parts = path.split('.')
    const last = parts.pop()!
    let obj = s as unknown as Record<string, unknown>
    for (const p of parts) obj = obj[p] as Record<string, unknown>
    obj[last] = typeof value === 'string' ? value.replace(/\r\n/g, '\n') : value
    await saveSite(supabase, s)
  })
}

export async function saveEmailSettings(input: PrivateSettings['email']): Promise<Result> {
  return guard(async () => {
    const { supabase } = await requireAdmin()
    const email = emailSettingsSchema.parse(input)
    const { data, error } = await supabase.from('private_settings').select('data').eq('id', 1).single()
    if (error) throw new Error(error.message)
    const merged = mergeSettings(PRIVATE_DEFAULTS, data.data)
    merged.email = email
    const { error: e2 } = await supabase.from('private_settings').update({ data: merged }).eq('id', 1)
    if (e2) throw new Error(e2.message)
  })
}

export async function saveZelle(input: PrivateSettings['zelle']): Promise<Result> {
  return guard(async () => {
    const { supabase } = await requireAdmin()
    const zelle = zelleSchema.parse(input)
    const { data, error } = await supabase.from('private_settings').select('data').eq('id', 1).single()
    if (error) throw new Error(error.message)
    const merged = mergeSettings(PRIVATE_DEFAULTS, data.data)
    merged.zelle = zelle
    const { error: e2 } = await supabase.from('private_settings').update({ data: merged }).eq('id', 1)
    if (e2) throw new Error(e2.message)
    updateTag('settings')
  })
}

// ---------------------------------------------------------------------------
// Uploads (originals go straight from the phone to private storage)
// ---------------------------------------------------------------------------
const uploadSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']),
  size: z.number().int().positive().max(MAX_ORIGINAL_BYTES, 'Images can be up to 30 MB.'),
})
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif' }

export async function createUploadUrl(input: { contentType: string; size: number }): Promise<Result<{ path: string; token: string }>> {
  return guard(async () => {
    await requireAdmin()
    const parsed = uploadSchema.safeParse(input)
    if (!parsed.success) throw new UserError(parsed.error.issues[0]?.message.includes('30 MB') ? 'Images can be up to 30 MB.' : 'Please choose a JPG, PNG, WebP or iPhone (HEIC) photo.')
    const path = `incoming/${randomUUID()}.${EXT[parsed.data.contentType]}`
    const { data, error } = await adminClient().storage.from(BUCKET_ORIGINALS).createSignedUploadUrl(path)
    if (error || !data) throw new Error(error?.message)
    return { path: data.path, token: data.token }
  })
}

/** Read an uploaded original and move it to its permanent private location. */
async function takeOriginal(uploadPath: string, pieceId: string) {
  if (!/^incoming\/[0-9a-f-]{36}\.(jpg|png|webp|heic|heif)$/.test(uploadPath)) throw new UserError('Upload not found. Please choose the image again.')
  const buf = await downloadObject(BUCKET_ORIGINALS, uploadPath)
  if (!sniffImageType(buf)) {
    await removeObject(BUCKET_ORIGINALS, uploadPath)
    throw new UnreadableImageError()
  }
  const dest = `pieces/${pieceId}/${newVersion()}-original.${uploadPath.split('.').pop()}`
  const { error } = await adminClient().storage.from(BUCKET_ORIGINALS).move(uploadPath, dest)
  if (error) throw new Error(error.message)
  return { buf, originalPath: dest }
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------
const pieceFields = z.object({
  title: z.string().trim().max(200),
  kind: z.enum(['watercolor', 'card']),
  price: z.string().max(20),
  subject: z.string().trim().max(80),
  size: z.string().trim().max(80),
  year: z.string().trim().max(20),
  status: z.enum(['available', 'reserved', 'sold', 'not_for_sale']),
  description: z.string().trim().max(5000),
  alt_text: z.string().trim().max(500),
  published: z.boolean(),
  featured: z.boolean(),
})
export type PieceFields = z.infer<typeof pieceFields>

function toRow(f: Partial<PieceFields>) {
  const row: Record<string, unknown> = { ...f }
  if ('price' in f) {
    delete row.price
    const cents = parsePriceToCents(f.price)
    if (f.price && f.price.trim() !== '' && cents === null) throw new UserError('Price must be a number, like 85 or 85.50.')
    row.price_cents = cents
  }
  if ('title' in f && !f.title) row.title = 'Untitled'
  return row
}

export async function createPieceFromUpload(uploadPath: string, fields: PieceFields): Promise<Result<{ id: string; slug: string }>> {
  return guard(async () => {
    const { supabase } = await requireAdmin()
    const f = pieceFields.parse(fields)
    if (f.published && !f.alt_text) throw new UserError('Add alt text (a short description of the image) before publishing.')
    const id = randomUUID()
    const { buf, originalPath } = await takeOriginal(uploadPath, id)
    try {
      const img = await storePieceImage(id, buf)
      const { data: first } = await supabase.from('pieces').select('sort_order').order('sort_order', { ascending: true }).limit(1).maybeSingle()
      const row = toRow(f)
      const slug = await uniqueSlug(supabase, (row.title as string) || 'untitled')
      const { error } = await supabase.from('pieces').insert({
        id,
        slug,
        ...row,
        ...img,
        original_path: originalPath,
        sort_order: (first?.sort_order ?? 1) - 1,
      })
      if (error) throw new Error(error.message)
      updateTag('pieces')
      return { id, slug }
    } catch (e) {
      await removeObject(BUCKET_ORIGINALS, originalPath)
      await removeFolder(BUCKET_PUBLIC, `pieces/${id}`).catch(() => {})
      throw e
    }
  })
}

export async function updatePiece(id: string, fields: Partial<PieceFields>): Promise<Result> {
  return guard(async () => {
    const { supabase } = await requireAdmin()
    z.uuid().parse(id)
    const f = pieceFields.partial().parse(fields)
    if (f.published === true || 'alt_text' in f) {
      const { data: cur } = await supabase.from('pieces').select('alt_text, published').eq('id', id).single()
      const alt = 'alt_text' in f ? f.alt_text : cur?.alt_text
      const pub = f.published ?? cur?.published
      if (pub && !alt) throw new UserError('Alt text is required for published pieces. Add it in Edit first.')
    }
    const { error } = await supabase.from('pieces').update(toRow(f)).eq('id', id)
    if (error) throw new Error(error.message)
    updateTag('pieces')
  })
}

export async function replacePieceImage(id: string, uploadPath: string): Promise<Result<{ image_path: string; image_width: number; image_height: number }>> {
  return guard(async () => {
    const { supabase } = await requireAdmin()
    z.uuid().parse(id)
    const { data: cur, error: e1 } = await supabase.from('pieces').select('image_path, original_path').eq('id', id).single()
    if (e1 || !cur) throw new UserError('That piece no longer exists.')
    const { buf, originalPath } = await takeOriginal(uploadPath, id)
    const img = await storePieceImage(id, buf)
    const { error } = await supabase.from('pieces').update({ ...img, original_path: originalPath }).eq('id', id)
    if (error) throw new Error(error.message)
    await removeFolder(BUCKET_PUBLIC, cur.image_path)
    await removeObject(BUCKET_ORIGINALS, cur.original_path)
    updateTag('pieces')
    return img
  })
}

export async function deletePiece(id: string): Promise<Result> {
  return guard(async () => {
    const { supabase } = await requireAdmin()
    z.uuid().parse(id)
    const { data: cur } = await supabase.from('pieces').select('image_path, original_path').eq('id', id).single()
    const { error } = await supabase.from('pieces').delete().eq('id', id)
    if (error) throw new Error(error.message)
    if (cur) {
      await removeFolder(BUCKET_PUBLIC, cur.image_path)
      await removeObject(BUCKET_ORIGINALS, cur.original_path)
    }
    updateTag('pieces')
  })
}

export async function reorderPieces(ids: string[]): Promise<Result> {
  return guard(async () => {
    const { supabase } = await requireAdmin()
    const list = z.array(z.uuid()).max(2000).parse(ids)
    const { error } = await supabase.rpc('reorder_pieces', { p_ids: list })
    if (error) throw new Error(error.message)
    updateTag('pieces')
  })
}

// ---------------------------------------------------------------------------
// About photo
// ---------------------------------------------------------------------------
const SITE_IMAGES = { about: 'aboutImg', logo: 'logoImg' } as const
export type SiteImageKind = keyof typeof SITE_IMAGES

/** The About photo or the logo: process an upload from private storage and publish it. */
export async function setSiteImage(kind: SiteImageKind, uploadPath: string): Promise<Result> {
  return guard(async () => {
    const { supabase } = await requireAdmin()
    const key = SITE_IMAGES[z.enum(['about', 'logo']).parse(kind)]
    if (!/^incoming\/[0-9a-f-]{36}\.(jpg|png|webp|heic|heif)$/.test(uploadPath)) throw new UserError('Upload not found.')
    const buf = await downloadObject(BUCKET_ORIGINALS, uploadPath)
    const img = await processUpload(buf)
    const folder = `site/${kind}/${newVersion()}`
    await uploadProcessed(folder, img)
    await adminClient().storage.from(BUCKET_ORIGINALS).move(uploadPath, `site/${kind}-${newVersion()}.${uploadPath.split('.').pop()}`)
    const s = await loadSite(supabase)
    const old = s[key]?.path
    s[key] = { path: folder, width: img.width, height: img.height }
    await saveSite(supabase, s)
    if (old) await removeFolder(BUCKET_PUBLIC, old)
  })
}

export async function removeSiteImage(kind: SiteImageKind): Promise<Result> {
  return guard(async () => {
    const { supabase } = await requireAdmin()
    const key = SITE_IMAGES[z.enum(['about', 'logo']).parse(kind)]
    const s = await loadSite(supabase)
    const old = s[key]?.path
    s[key] = null
    await saveSite(supabase, s)
    if (old) await removeFolder(BUCKET_PUBLIC, old)
  })
}

// ---------------------------------------------------------------------------
// Orders and inquiries
// ---------------------------------------------------------------------------
export async function setOrderStatus(id: string, status: string): Promise<Result> {
  return guard(async () => {
    const { supabase } = await requireAdmin()
    z.uuid().parse(id)
    const s = z.enum(['awaiting_payment', 'paid', 'shipped', 'cancelled']).parse(status)
    const { error } = await supabase.rpc('set_order_status', { p_order_id: id, p_status: s })
    if (error) throw new Error(error.message)
    updateTag('pieces')
  })
}

export async function updateInquiry(id: string, patch: { status?: string; notes?: string }): Promise<Result> {
  return guard(async () => {
    const { supabase } = await requireAdmin()
    z.uuid().parse(id)
    const p = z
      .object({ status: z.enum([...new Set([...MESSAGE_STATUSES, ...COMMISSION_STATUSES])] as [string, ...string[]]).optional(), notes: z.string().max(10000).optional() })
      .parse(patch)
    const { error } = await supabase.from('inquiries').update(p).eq('id', id)
    if (error) throw new Error(error.message.includes('inquiries_status_check') ? 'That status does not apply to this inquiry.' : error.message)
  })
}

export async function deleteInquiry(id: string): Promise<Result> {
  return guard(async () => {
    const { supabase } = await requireAdmin()
    z.uuid().parse(id)
    const { data: cur } = await supabase.from('inquiries').select('reference_image_path').eq('id', id).single()
    const { error } = await supabase.from('inquiries').delete().eq('id', id)
    if (error) throw new Error(error.message)
    await removeObject(BUCKET_REFERENCES, cur?.reference_image_path)
  })
}

export async function sendTestEmail(): Promise<Result<{ to: string; delivered: boolean }>> {
  return guard(async () => {
    await requireAdmin()
    const to = (await notifyAddress())
    const r = await sendEmail({ kind: 'test', to, subject: 'Test email from your studio', text: 'This is a test. If you can read it, notification emails are working.' })
    return { to, delivered: r.ok }
  })
}

// ---------------------------------------------------------------------------
// Studio members (more than one person can have access)
// ---------------------------------------------------------------------------
async function findUserByEmail(email: string) {
  const db = adminClient()
  for (let page = 1; page < 50; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 })
    if (error) throw new Error(error.message)
    const u = data.users.find((x) => x.email?.toLowerCase() === email.toLowerCase())
    if (u) return u
    if (data.users.length < 200) return null
  }
  return null
}

/** Give someone studio access. New accounts get a temporary password, shown once to share with them. */
export async function addMember(input: string): Promise<Result<{ email: string; tempPassword?: string }>> {
  return guard(async () => {
    await requireAdmin()
    const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Please enter a valid email address.')).parse(input)
    const db = adminClient()
    let user = await findUserByEmail(email)
    let tempPassword: string | undefined
    if (!user) {
      tempPassword = randomBytes(12).toString('base64url')
      const { data, error } = await db.auth.admin.createUser({ email, password: tempPassword, email_confirm: true })
      if (error) throw new Error(error.message)
      user = data.user
    }
    const { error } = await db.from('admins').upsert({ user_id: user.id }, { onConflict: 'user_id', ignoreDuplicates: true })
    if (error) throw new Error(error.message)
    return { email, tempPassword }
  })
}

/** Remove someone's access and their sign-in. You cannot remove yourself, so there is always one member. */
export async function removeMember(userId: string): Promise<Result> {
  return guard(async () => {
    const me = await requireAdmin()
    z.uuid().parse(userId)
    if (userId === me.userId) throw new UserError('You cannot remove yourself.')
    const db = adminClient()
    const { data: row } = await db.from('admins').select('user_id').eq('user_id', userId).maybeSingle()
    if (!row) throw new UserError('That person is not a member.')
    const { error } = await db.auth.admin.deleteUser(userId)
    if (error) throw new Error(error.message)
  })
}

// ---------------------------------------------------------------------------
// Email list
// ---------------------------------------------------------------------------
export async function deleteSubscriber(id: string): Promise<Result> {
  return guard(async () => {
    const { supabase } = await requireAdmin()
    z.uuid().parse(id)
    const { error } = await supabase.from('subscribers').delete().eq('id', id)
    if (error) throw new Error(error.message)
  })
}
