import { randomUUID } from 'node:crypto'
import { fail, json, readJson, sameOrigin, TOO_MANY } from '@/lib/api'
import { rateLimit } from '@/lib/ratelimit'
import { adminClient } from '@/lib/supabase/admin'
import { BUCKET_REFERENCES } from '@/lib/storage'
import { signToken } from '@/lib/tokens'
import { firstError, referenceUploadSchema } from '@/lib/validation'
import { getSiteSettings } from '@/lib/settings'

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif' }

/**
 * Issues a one-time signed upload URL for a commission reference image, so the photo goes straight
 * to private storage instead of through the server (phone photos exceed serverless body limits).
 * The bucket enforces the size and type limits; the returned token ties the upload to one request.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail('Forbidden', 403)
  const body = await readJson(req)
  if (!body) return fail('Invalid request.')
  const s = await getSiteSettings()
  if (!s.show.commissions || !s.comm.open) return fail('Commissions are not open right now.', 403)
  if (!(await rateLimit('ref-upload', 6, 600))) return fail(TOO_MANY, 429)

  const parsed = referenceUploadSchema.safeParse(body)
  if (!parsed.success) return fail(firstError(parsed.error))

  const path = `incoming/${randomUUID()}.${EXT[parsed.data.contentType]}`
  const { data, error } = await adminClient().storage.from(BUCKET_REFERENCES).createSignedUploadUrl(path)
  if (error || !data) return fail('Uploads are not available right now. Please send your request without the image.', 500)

  return json({ path: data.path, token: data.token, referenceToken: signToken(data.path, 3600) })
}
