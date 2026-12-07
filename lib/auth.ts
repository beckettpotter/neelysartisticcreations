import 'server-only'
import { redirect } from 'next/navigation'
import { sessionClient } from './supabase/server'

export type AdminCheck =
  | { ok: true; supabase: Awaited<ReturnType<typeof sessionClient>>; userId: string; email: string }
  | { ok: false; reason: 'signed-out' | 'mfa-required' | 'not-admin' }

/**
 * Verifies the session with the Supabase Auth server (getUser, not getSession), requires the
 * second factor when one is enrolled, and checks the admins table.
 */
export async function checkAdmin(): Promise<AdminCheck> {
  const supabase = await sessionClient()
  const { data: userData, error } = await supabase.auth.getUser()
  if (error || !userData.user) return { ok: false, reason: 'signed-out' }

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') return { ok: false, reason: 'mfa-required' }

  const { data: adminRow } = await supabase.from('admins').select('user_id').eq('user_id', userData.user.id).maybeSingle()
  if (!adminRow) return { ok: false, reason: 'not-admin' }

  return { ok: true, supabase, userId: userData.user.id, email: userData.user.email ?? '' }
}

/** For studio pages: redirect to sign-in when the visitor is not the admin. */
export async function requireAdminPage() {
  const res = await checkAdmin()
  if (!res.ok) {
    redirect(res.reason === 'mfa-required' ? '/studio/login?step=mfa' : res.reason === 'not-admin' ? '/studio/login?error=not-admin' : '/studio/login')
  }
  return res
}

export class NotAuthorizedError extends Error {
  constructor() {
    super('Not signed in')
  }
}

/** For server actions and admin route handlers. */
export async function requireAdmin() {
  const res = await checkAdmin()
  if (!res.ok) throw new NotAuthorizedError()
  return res
}
