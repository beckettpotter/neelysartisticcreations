import 'server-only'
import { NextResponse } from 'next/server'

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

export function fail(error: string, status = 400) {
  return json({ error }, status)
}

export const TOO_MANY = 'Too many requests. Please wait a few minutes and try again.'

/** Read a small JSON body. Rejects anything larger than maxBytes or not JSON. */
export async function readJson(req: Request, maxBytes = 32 * 1024): Promise<Record<string, unknown> | null> {
  const type = req.headers.get('content-type') || ''
  if (!type.includes('application/json')) return null
  const text = await req.text()
  if (text.length > maxBytes) return null
  try {
    const v = JSON.parse(text)
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** Requests must come from this site (blocks simple cross-site form posts). */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin')
  if (!origin) return true // same-origin fetches from older browsers may omit it; JSON content type still required
  try {
    return new URL(origin).host === new URL(req.url).host || origin === process.env.NEXT_PUBLIC_SITE_URL
  } catch {
    return false
  }
}

export function honeypotTripped(body: Record<string, unknown>): boolean {
  return typeof body.company === 'string' && body.company.trim() !== ''
}
