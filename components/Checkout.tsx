'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { formatPrice } from '@/lib/format'
import type { PublicPiece } from '@/lib/types'

interface Start {
  code: string
  memo: string
  zelleName: string
  zelleContact: string
  amountCents: number
  placeholder: boolean
  shippingText: string
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'blocked'>('idle')
  return (
    <button
      type="button"
      className="btn alt sm"
      aria-label={`Copy ${label}`}
      onClick={() =>
        navigator.clipboard?.writeText(text).then(
          () => setState('done'),
          () => setState('blocked'),
        ) ?? setState('blocked')
      }
    >
      {state === 'done' ? 'Copied' : state === 'blocked' ? 'Copy blocked' : 'Copy'}
    </button>
  )
}

/** The Zelle checkout flow from the spec. Payment is confirmed by Neely by hand, never automatically. */
export default function Checkout({ piece }: { piece: PublicPiece }) {
  const router = useRouter()
  const [start, setStart] = useState<Start | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    fetch('/api/checkout/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pieceId: piece.id }),
    })
      .then(async (r) => {
        const body = await r.json()
        if (!live) return
        if (r.ok) setStart(body)
        else setError(body.error || 'Checkout is not available right now.')
      })
      .catch(() => live && setError('Could not reach the studio. Please check your connection and try again.'))
    return () => {
      live = false
    }
  }, [piece.id])

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!start) return
    const fd = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/checkout/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pieceId: piece.id,
          code: start.code,
          name: fd.get('name'),
          email: fd.get('email'),
          note: fd.get('note'),
          company: fd.get('company'),
        }),
      })
      const body = await r.json()
      if (!r.ok) throw new Error(body.error || 'Something went wrong.')
      setDone(start.code)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <div role="status">
        <h2>Thank you</h2>
        <p>
          Your order code is <code>{done}</code>. Neely will check for your Zelle payment and confirm by email. This piece is now
          reserved for you.
        </p>
        <p className="note">Keep this code. It is also in the email we send you with these payment details.</p>
      </div>
    )
  }

  const amount = formatPrice(start?.amountCents ?? piece.price_cents)
  return (
    <div>
      <h2>Pay with Zelle</h2>
      <p className="lead">
        {piece.title} · <b>{amount}</b>
      </p>
      {!start && !error && <p className="note">Preparing your order code…</p>}
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      {start && (
        <>
          {start.placeholder && (
            <p className="warn">
              <b>Placeholder details:</b> the Zelle contact below is not real yet. Do not send real money.
            </p>
          )}
          <ol className="steps">
            <li>
              Open your bank or Zelle app and choose <b>Send</b>.
            </li>
            <li>
              Send to <b>{start.zelleName}</b> at <code>{start.zelleContact}</code> <CopyButton text={start.zelleContact} label="Zelle contact" />
            </li>
            <li>
              Amount: <b>{amount}</b>
            </li>
            <li>
              Add this note so Neely can match it: <code>{start.memo}</code> <CopyButton text={start.memo} label="payment note" />
            </li>
            <li>Return here and confirm that you sent it, below.</li>
          </ol>
          <p className="note">
            Zelle payments generally cannot be undone, so only use the details shown here. Neely confirms your payment when it arrives.
          </p>
          <form onSubmit={submit} noValidate={false}>
            <div className="hp" aria-hidden="true">
              <label htmlFor="co-company">Company</label>
              <input id="co-company" name="company" tabIndex={-1} autoComplete="off" />
            </div>
            <label htmlFor="co-name">Your name</label>
            <input id="co-name" name="name" required autoComplete="name" maxLength={120} />
            <label htmlFor="co-email">Your email</label>
            <input id="co-email" name="email" type="email" required autoComplete="email" maxLength={254} />
            <label htmlFor="co-note">Shipping address or pickup note</label>
            {start.shippingText && (
              <p className="note" id="co-note-h" style={{ margin: '0 0 6px' }}>
                {start.shippingText}
              </p>
            )}
            <textarea id="co-note" name="note" maxLength={1000} autoComplete="shipping street-address" aria-describedby={start.shippingText ? 'co-note-h' : undefined} />
            <div className="form-actions">
              <button className="btn go" type="submit" disabled={busy}>
                {busy ? 'Sending…' : 'I have sent the payment'}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  )
}
