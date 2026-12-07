import 'server-only'
import { adminClient } from './supabase/admin'
import { getPrivateSettings } from './settings'

export interface Email {
  kind: 'order-buyer' | 'order-owner' | 'message' | 'commission' | 'test'
  to: string
  subject: string
  text: string
  replyTo?: string
}

/** Where notifications go: the studio setting, else NOTIFY_EMAIL. */
export async function notifyAddress(): Promise<string> {
  const priv = await getPrivateSettings()
  return priv.email.notify || process.env.NOTIFY_EMAIL || ''
}

/** Reply-to for emails to buyers and clients, if the owner set one. */
export async function replyToAddress(): Promise<string | undefined> {
  const priv = await getPrivateSettings()
  return priv.email.replyTo || undefined
}

/** Real sending only when EMAIL_DELIVERY=resend and a key and sender are configured. */
export function emailMode(): 'resend' | 'log' {
  return process.env.EMAIL_DELIVERY === 'resend' && process.env.RESEND_API_KEY && process.env.EMAIL_FROM ? 'resend' : 'log'
}

/**
 * Sends (or, in log mode, records) an email and writes a row to email_log.
 * Never throws: a failed email must not undo an order or an inquiry that was already saved.
 */
export async function sendEmail(email: Email): Promise<{ ok: boolean }> {
  const mode = emailMode()
  let status: 'sent' | 'logged' | 'failed' = 'logged'
  let providerId: string | null = null
  let errorText: string | null = null

  if (!email.to) {
    status = 'failed'
    errorText = 'No recipient address configured'
  } else if (mode === 'resend') {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM,
          to: [email.to],
          subject: email.subject,
          text: email.text,
          ...(email.replyTo ? { reply_to: email.replyTo } : {}),
        }),
      })
      const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string }
      if (res.ok) {
        status = 'sent'
        providerId = body.id ?? null
      } else {
        status = 'failed'
        errorText = body.message || `HTTP ${res.status}`
      }
    } catch (e) {
      status = 'failed'
      errorText = e instanceof Error ? e.message : String(e)
    }
  } else if (process.env.NODE_ENV !== 'production') {
    console.info(`[email:${email.kind}] to=${email.to} subject=${JSON.stringify(email.subject)}\n${email.text}`)
  }

  const { error } = await adminClient().from('email_log').insert({
    kind: email.kind,
    to_address: email.to || '(none)',
    subject: email.subject,
    status,
    provider_id: providerId,
    error: errorText,
  })
  if (error) console.error('email_log insert failed', error.message)
  return { ok: status !== 'failed' }
}
