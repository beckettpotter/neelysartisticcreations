'use client'
import { useState } from 'react'
import { browserClient } from '@/lib/supabase/browser'

type Step = 'password' | 'mfa' | 'forgot'

export default function LoginForm({ initialStep, initialError }: { initialStep: 'password' | 'mfa'; initialError: string }) {
  const [step, setStep] = useState<Step>(initialStep)
  const [error, setError] = useState(initialError)
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const supabase = browserClient()

  // Full page load so the server sees the new session cookie.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload so the server sees the new session cookie
  const enter = () => window.location.assign('/studio/work')

  async function afterPassword() {
    const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (data && data.nextLevel === 'aal2' && data.currentLevel !== 'aal2') {
      setStep('mfa')
      setBusy(false)
    } else enter()
  }

  async function onPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({ email: String(fd.get('email')), password: String(fd.get('password')) })
    if (error) {
      setBusy(false)
      setError(error.message.toLowerCase().includes('invalid') ? 'That email and password did not match.' : error.message)
      return
    }
    await afterPassword()
  }

  async function onMfa(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const code = String(new FormData(e.currentTarget).get('code')).replace(/\s/g, '')
    setBusy(true)
    setError('')
    const { data: factors } = await supabase.auth.mfa.listFactors()
    const totp = factors?.totp?.[0]
    if (!totp) {
      setBusy(false)
      setError('No authenticator app is set up for this account.')
      return
    }
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: totp.id, code })
    if (error) {
      setBusy(false)
      setError('That code did not work. Check the time on your phone and try the newest code.')
      return
    }
    enter()
  }

  async function onForgot(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const email = String(new FormData(e.currentTarget).get('email'))
    setBusy(true)
    setError('')
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/studio/reset-password`,
    })
    setBusy(false)
    // Same message whether or not the address has an account.
    setInfo('If that address belongs to the studio account, a reset link is on its way. Check your email.')
  }

  return (
    <div className="card" style={{ maxWidth: 460, marginTop: 16 }}>
      {step === 'password' && (
        <form onSubmit={onPassword}>
          <label htmlFor="li-email">Email</label>
          <input id="li-email" name="email" type="email" autoComplete="username" required />
          <label htmlFor="li-pw">Password</label>
          <input id="li-pw" name="password" type="password" autoComplete="current-password" required />
          <div className="form-actions">
            <button className="btn go" type="submit" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
            <button type="button" className="btn alt sm" onClick={() => (setStep('forgot'), setError(''))}>
              Forgot password?
            </button>
          </div>
        </form>
      )}
      {step === 'mfa' && (
        <form onSubmit={onMfa}>
          <label htmlFor="li-code">6-digit code from your authenticator app</label>
          <input id="li-code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" required autoFocus />
          <div className="form-actions">
            <button className="btn go" type="submit" disabled={busy}>
              Verify
            </button>
            <button type="button" className="btn alt sm" onClick={() => supabase.auth.signOut().then(() => (setStep('password'), setError('')))}>
              Use a different account
            </button>
          </div>
        </form>
      )}
      {step === 'forgot' && (
        <form onSubmit={onForgot}>
          <label htmlFor="li-femail">Email</label>
          <input id="li-femail" name="email" type="email" autoComplete="username" required />
          <div className="form-actions">
            <button className="btn go" type="submit" disabled={busy}>
              Email me a reset link
            </button>
            <button type="button" className="btn alt sm" onClick={() => (setStep('password'), setInfo(''))}>
              Back to sign-in
            </button>
          </div>
        </form>
      )}
      <p role="alert" className="err" style={{ marginTop: 12, marginBottom: 0 }}>
        {error}
      </p>
      {info && (
        <p role="status" className="ok" style={{ marginBottom: 0 }}>
          {info}
        </p>
      )}
    </div>
  )
}
