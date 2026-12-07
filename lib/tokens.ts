import 'server-only'
import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

function key(): Buffer {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret) throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY')
  return createHash('sha256').update('neely-token:' + secret).digest()
}

/** A short signed token binding a value (such as an upload path) to an expiry time. */
export function signToken(value: string, ttlSeconds: number): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds
  const body = Buffer.from(JSON.stringify({ v: value, exp })).toString('base64url')
  const sig = createHmac('sha256', key()).update(body).digest('base64url')
  return `${body}.${sig}`
}

export function verifyToken(token: string): string | null {
  const [body, sig] = token.split('.')
  if (!body || !sig) return null
  const expected = createHmac('sha256', key()).update(body).digest()
  const given = Buffer.from(sig, 'base64url')
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null
  try {
    const { v, exp } = JSON.parse(Buffer.from(body, 'base64url').toString()) as { v: string; exp: number }
    if (typeof v !== 'string' || exp < Date.now() / 1000) return null
    return v
  } catch {
    return null
  }
}
