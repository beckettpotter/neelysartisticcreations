import { NextResponse } from 'next/server'
import { sessionClient } from '@/lib/supabase/server'

/** Exchanges the one-time code from a password-reset email for a session. */
export async function GET(req: Request) {
  const url = new URL(req.url)
  const code = url.searchParams.get('code')
  const nextParam = url.searchParams.get('next') ?? '/studio'
  // Only allow redirects within the studio.
  const next = /^\/studio(\/[a-z-]*)?$/.test(nextParam) ? nextParam : '/studio'
  if (code) {
    const supabase = await sessionClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(new URL(next, url.origin))
  }
  return NextResponse.redirect(new URL('/studio/login?error=link', url.origin))
}
