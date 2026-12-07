'use client'
import { useEffect, useState } from 'react'
import { browserClient } from '@/lib/supabase/browser'
import ConfirmButton from './ConfirmButton'

type Factor = { id: string; status: string }

/** Optional authenticator-app (TOTP) second step at sign-in, via Supabase Auth MFA. */
export default function Mfa() {
  const supabase = browserClient()
  const [factor, setFactor] = useState<Factor | null>(null)
  const [enroll, setEnroll] = useState<{ id: string; qr: string; secret: string } | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [loaded, setLoaded] = useState(false)

  const refresh = () =>
    supabase.auth.mfa.listFactors().then(({ data }) => {
      setFactor((data?.totp?.[0] as Factor | undefined) ?? null)
      setLoaded(true)
    })
  useEffect(() => {
    void refresh()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function start() {
    setMsg(null)
    // Clear any half-finished setup first.
    const { data: all } = await supabase.auth.mfa.listFactors()
    for (const f of all?.all ?? []) if (f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id })
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Authenticator app' })
    if (error || !data) return setMsg({ ok: false, text: error?.message ?? 'Could not start setup.' })
    setEnroll({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret })
  }

  async function verify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!enroll) return
    const code = String(new FormData(e.currentTarget).get('code')).replace(/\s/g, '')
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: enroll.id, code })
    if (error) return setMsg({ ok: false, text: 'That code did not work. Try the newest code from the app.' })
    setEnroll(null)
    setMsg({ ok: true, text: 'Two-step sign-in is on. You will be asked for a code each time you sign in.' })
    refresh()
  }

  async function remove() {
    if (!factor) return
    const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id })
    if (error) return setMsg({ ok: false, text: error.message })
    setMsg({ ok: true, text: 'Two-step sign-in is off.' })
    refresh()
  }

  if (!loaded) return <p className="note">Loading…</p>
  return (
    <div>
      {factor?.status === 'verified' ? (
        <>
          <p className="note">On: sign-in asks for a code from your authenticator app.</p>
          <ConfirmButton label="Turn off two-step sign-in" confirmLabel="Really turn off?" onConfirm={remove} />
        </>
      ) : enroll ? (
        <form onSubmit={verify}>
          <p className="note">Scan this with an authenticator app (such as Google Authenticator or 1Password), then enter the 6-digit code it shows.</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={enroll.qr} alt="QR code for your authenticator app" width={180} height={180} style={{ background: '#fff', padding: 8, borderRadius: 6 }} />
          <p className="note">
            Or type this key: <code>{enroll.secret}</code>
          </p>
          <label htmlFor="mfa-code">Code</label>
          <input id="mfa-code" name="code" inputMode="numeric" autoComplete="one-time-code" required style={{ maxWidth: 200 }} />
          <div className="form-actions">
            <button className="btn go" type="submit">
              Turn on
            </button>
            <button className="btn alt" type="button" onClick={() => setEnroll(null)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className="note">Adds a code from an app on your phone to each sign-in, so a stolen password is not enough.</p>
          <button type="button" className="btn alt" onClick={start}>
            Set up two-step sign-in
          </button>
        </>
      )}
      {msg && (
        <p role={msg.ok ? 'status' : 'alert'} className={msg.ok ? 'ok' : 'err'} style={{ marginTop: 10 }}>
          {msg.text}
        </p>
      )}
    </div>
  )
}
