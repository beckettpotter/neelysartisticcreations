import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { sessionClient } from '@/lib/supabase/server'
import PasswordForm from '@/components/studio/PasswordForm'

export const metadata: Metadata = { title: 'Choose a new password', robots: { index: false, follow: false } }

export default async function ResetPasswordPage() {
  const supabase = await sessionClient()
  const { data } = await supabase.auth.getUser()
  if (!data.user) redirect('/studio/login?error=link')
  return (
    <>
      <h1 style={{ fontSize: 'clamp(1.6rem, 3.6vw, 2.1rem)' }}>Choose a new password</h1>
      <div className="card" style={{ maxWidth: 460, marginTop: 16 }}>
        <PasswordForm after="/studio/work" />
      </div>
    </>
  )
}
