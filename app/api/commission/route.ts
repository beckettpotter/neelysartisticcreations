import { randomUUID } from 'node:crypto'
import { fail, honeypotTripped, json, readJson, sameOrigin, TOO_MANY } from '@/lib/api'
import { notifyAddress, sendEmail } from '@/lib/email'
import { MAX_REFERENCE_BYTES, processReference, UnreadableImageError } from '@/lib/images'
import { rateLimit } from '@/lib/ratelimit'
import { getSiteSettings } from '@/lib/settings'
import { adminClient } from '@/lib/supabase/admin'
import { BUCKET_REFERENCES, downloadObject, removeObject } from '@/lib/storage'
import { verifyToken } from '@/lib/tokens'
import { commissionSchema, firstError } from '@/lib/validation'
import { publicEnv } from '@/lib/env'

export const maxDuration = 60

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail('Forbidden', 403)
  const body = await readJson(req)
  if (!body) return fail('Please check the form and try again.')
  if (honeypotTripped(body)) return json({ ok: true })

  const s = await getSiteSettings()
  if (!s.show.commissions || !s.comm.open) return fail('Commissions are not open right now. Please use the message form instead.', 403)
  if (!(await rateLimit('commission', 5, 600))) return fail(TOO_MANY, 429)

  const parsed = commissionSchema.safeParse(body)
  if (!parsed.success) return fail(firstError(parsed.error))
  const c = parsed.data
  const allowedSizes = [...s.comm.sizes.map((r) => r.size), 'Custom or not sure']
  if (!allowedSizes.includes(c.size)) return fail('Please choose a size from the list.')

  // Reference image: verify the signed token, then convert to a private, metadata-free JPEG.
  let referencePath: string | null = null
  if (c.referenceToken) {
    const uploaded = verifyToken(c.referenceToken)
    if (!uploaded || !uploaded.startsWith('incoming/')) return fail('The reference image upload expired. Please attach it again.')
    try {
      const raw = await downloadObject(BUCKET_REFERENCES, uploaded)
      if (raw.length > MAX_REFERENCE_BYTES) throw new UnreadableImageError('Reference images can be up to 15 MB.')
      const jpg = await processReference(raw)
      const dest = `requests/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.jpg`
      const { error } = await adminClient().storage.from(BUCKET_REFERENCES).upload(dest, jpg, { contentType: 'image/jpeg' })
      if (error) throw new Error(error.message)
      referencePath = dest
    } catch (e) {
      await removeObject(BUCKET_REFERENCES, uploaded)
      if (e instanceof UnreadableImageError) return fail('That reference image could not be read. Try a JPG or PNG, or send without it.')
      console.error('reference processing failed', e)
      return fail('The reference image could not be saved. Please try again, or send without it.', 500)
    }
    await removeObject(BUCKET_REFERENCES, uploaded)
  }

  const { error } = await adminClient().from('inquiries').insert({
    type: 'commission',
    name: c.name,
    email: c.email,
    phone: c.phone,
    project_type: c.projectType,
    size: c.size,
    budget: c.budget,
    needed_by: c.neededBy || null,
    message: c.message,
    reference_image_path: referencePath,
  })
  if (error) {
    console.error('commission insert failed', error.message)
    await removeObject(BUCKET_REFERENCES, referencePath)
    return fail('Your request could not be saved. Please try again, or email the studio directly.', 500)
  }

  await sendEmail({
    kind: 'commission',
    to: notifyAddress(),
    replyTo: c.email,
    subject: `New commission request: ${c.projectType} (from ${c.name})`,
    text: [
      `${c.name} <${c.email}> requested a commission.`,
      '',
      `Project: ${c.projectType}`,
      `Size: ${c.size}`,
      `Budget: ${c.budget}`,
      c.neededBy ? `Needed by: ${c.neededBy}` : '',
      c.phone ? `Phone: ${c.phone}` : '',
      `Reference image: ${referencePath ? 'yes (view it in the studio)' : 'none'}`,
      '',
      c.message,
      '',
      `See it in the studio: ${publicEnv.siteUrl()}/studio/inquiries`,
    ]
      .filter((l, i, a) => l !== '' || a[i - 1] !== '')
      .join('\n'),
  })
  return json({ ok: true })
}
