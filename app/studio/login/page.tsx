import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import LoginForm from '@/components/studio/LoginForm'
import { checkAdmin } from '@/lib/auth'

export const metadata: Metadata = { title: 'Studio sign-in', robots: { index: false, follow: false } }

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ step?: string; error?: string }> }) {
  const sp = await searchParams
  const res = await checkAdmin()
  if (res.ok) redirect('/studio/work')
  const step = !res.ok && res.reason === 'mfa-required' ? 'mfa' : 'password'
  const error =
    sp.error === 'not-admin'
      ? 'This account does not have studio access.'
      : sp.error === 'link'
        ? 'That sign-in link has expired or was already used. Please request a new one.'
        : ''
  return (
    <>
      <h1 style={{ fontSize: 'clamp(1.6rem, 3.6vw, 2.1rem)' }}>Studio sign-in</h1>
      <p className="lead" style={{ marginTop: 6 }}>
        Neely signs in here to manage the gallery, orders, inquiries and site content.
      </p>
      <LoginForm initialStep={step} initialError={error} />
    </>
  )
}
