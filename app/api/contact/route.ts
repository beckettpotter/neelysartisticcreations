import { fail, honeypotTripped, json, readJson, sameOrigin, TOO_MANY } from '@/lib/api'
import { notifyAddress, sendEmail } from '@/lib/email'
import { rateLimit } from '@/lib/ratelimit'
import { adminClient } from '@/lib/supabase/admin'
import { firstError, messageSchema } from '@/lib/validation'
import { getSiteUrl } from '@/lib/settings'

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail('Forbidden', 403)
  const body = await readJson(req)
  if (!body) return fail('Please check the form and try again.')
  // Bots that fill the hidden field get a normal-looking reply and nothing is saved.
  if (honeypotTripped(body)) return json({ ok: true })
  if (!(await rateLimit('contact', 5, 600))) return fail(TOO_MANY, 429)

  const parsed = messageSchema.safeParse(body)
  if (!parsed.success) return fail(firstError(parsed.error))
  const m = parsed.data

  const { error } = await adminClient().from('inquiries').insert({
    type: 'message',
    name: m.name,
    email: m.email,
    topic: m.topic,
    message: m.message,
  })
  if (error) {
    console.error('inquiry insert failed', error.message)
    return fail('Your message could not be saved. Please try again, or email the studio directly.', 500)
  }

  await sendEmail({
    kind: 'message',
    to: (await notifyAddress()),
    replyTo: m.email,
    subject: `New message: ${m.topic} (from ${m.name})`,
    text: `${m.name} <${m.email}> sent a message.\n\nTopic: ${m.topic}\n\n${m.message}\n\nReply to this email to answer, or see it in the studio: ${(await getSiteUrl())}/studio/inquiries`,
  })
  return json({ ok: true })
}
