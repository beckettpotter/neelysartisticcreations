'use client'
import { useState } from 'react'
import { browserClient } from '@/lib/supabase/browser'

export default function PasswordForm({ after }: { after?: string }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const fd = new FormData(form)
    const pw = String(fd.get('pw'))
    if (pw.length < 10) return setMsg({ ok: false, text: 'Use at least 10 characters.' })
    if (pw !== String(fd.get('pw2'))) return setMsg({ ok: false, text: 'The two passwords do not match.' })
    setBusy(true)
    const { error } = await browserClient().auth.updateUser({ password: pw })
    setBusy(false)
    if (error) return setMsg({ ok: false, text: error.message })
    form.reset()
    setMsg({ ok: true, text: 'Password changed.' })
    if (after) window.location.assign(after)
  }
  return (
    <form onSubmit={submit}>
      <label htmlFor="pw">New password (at least 10 characters)</label>
      <input id="pw" name="pw" type="password" autoComplete="new-password" required minLength={10} />
      <label htmlFor="pw2">Repeat new password</label>
      <input id="pw2" name="pw2" type="password" autoComplete="new-password" required minLength={10} />
      <div className="form-actions">
        <button className="btn go" type="submit" disabled={busy}>
          Change password
        </button>
      </div>
      {msg && (
        <p role={msg.ok ? 'status' : 'alert'} className={msg.ok ? 'ok' : 'err'} style={{ marginTop: 10 }}>
          {msg.text}
        </p>
      )}
    </form>
  )
}
