import { createHash, timingSafeEqual } from 'node:crypto'
import { revalidateTag } from 'next/cache'
import { fail, json } from '@/lib/api'

/**
 * Refresh cached public pages after content was changed outside the studio
 * (seed, backup restore, SQL). Called by scripts with the service-role key; never by browsers.
 */
export async function POST(req: Request) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  const given = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  const digest = (s: string) => createHash('sha256').update(s).digest()
  if (!secret || !given || !timingSafeEqual(digest(given), digest(secret))) return fail('Not authorized.', 401)
  revalidateTag('pieces', { expire: 0 })
  revalidateTag('settings', { expire: 0 })
  return json({ ok: true })
}
