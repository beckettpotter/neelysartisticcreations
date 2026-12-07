import 'server-only'
import { createHash } from 'node:crypto'
import { headers } from 'next/headers'
import { adminClient } from './supabase/admin'

/** A salted hash of the visitor's IP address; raw addresses are never stored. */
export async function visitorKey(): Promise<string> {
  const h = await headers()
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || h.get('x-real-ip') || 'unknown'
  const salt = process.env.RATE_LIMIT_SALT || 'unsalted'
  return createHash('sha256').update(salt + ':' + ip).digest('hex').slice(0, 32)
}

/** Returns true if the request is allowed. Fails closed if the database cannot be reached. */
export async function rateLimit(bucket: string, max: number, windowSeconds: number): Promise<boolean> {
  const key = `${bucket}:${await visitorKey()}`
  const { data, error } = await adminClient().rpc('rate_limit_hit', {
    p_key: key,
    p_window_seconds: windowSeconds,
    p_max: max,
  })
  if (error) {
    console.error('rate limit check failed', error.message)
    return false
  }
  return data === true
}
