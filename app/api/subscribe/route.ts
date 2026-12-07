import { fail, honeypotTripped, json, readJson, sameOrigin, TOO_MANY } from '@/lib/api'
import { rateLimit } from '@/lib/ratelimit'
import { getSiteSettings } from '@/lib/settings'
import { adminClient } from '@/lib/supabase/admin'
import { firstError, subscribeSchema } from '@/lib/validation'

/** Email list signup. Stores the address only; Neely writes to the list herself. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail('Forbidden', 403)
  const body = await readJson(req, 4 * 1024)
  if (!body) return fail('Please check the form and try again.')
  if (honeypotTripped(body)) return json({ ok: true })
  const site = await getSiteSettings()
  if (!site.newsletter.on) return fail('The email list is closed right now.', 404)
  if (!(await rateLimit('subscribe', 5, 600))) return fail(TOO_MANY, 429)

  const parsed = subscribeSchema.safeParse(body)
  if (!parsed.success) return fail(firstError(parsed.error))

  const { error } = await adminClient().from('subscribers').insert({ email: parsed.data.email })
  // Already on the list: answer the same way, so the form never reveals who has signed up.
  if (error && error.code !== '23505') {
    console.error('subscriber insert failed', error.message)
    return fail('That did not work. Please try again in a moment.', 500)
  }
  return json({ ok: true })
}
