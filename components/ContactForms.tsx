'use client'
import { useId, useRef, useState } from 'react'
import { BUDGETS, MESSAGE_TOPICS, PROJECT_TYPES } from '@/lib/format'
import { browserClient } from '@/lib/supabase/browser'

type State = { kind: 'idle' } | { kind: 'busy'; text?: string } | { kind: 'ok'; text: string } | { kind: 'error'; text: string }

function Honeypot() {
  const id = useId()
  return (
    <div className="hp" aria-hidden="true">
      <label htmlFor={id}>Company</label>
      <input id={id} name="company" tabIndex={-1} autoComplete="off" />
    </div>
  )
}

function Status({ state }: { state: State }) {
  return (
    <p role="status" aria-live="polite" className="note" style={{ marginTop: 12 }}>
      {state.kind === 'ok' && <span className="ok">{state.text}</span>}
      {state.kind === 'error' && <span className="err">{state.text}</span>}
      {state.kind === 'busy' && state.text}
    </p>
  )
}

async function postJson(url: string, body: unknown) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const data = (await r.json().catch(() => ({}))) as Record<string, string>
  if (!r.ok) throw new Error(data.error || 'Something went wrong. Please try again.')
  return data
}

export function MessageForm({ initialMessage }: { initialMessage: string }) {
  const [state, setState] = useState<State>({ kind: 'idle' })
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const fd = new FormData(form)
    setState({ kind: 'busy', text: 'Sending…' })
    try {
      await postJson('/api/contact', Object.fromEntries(fd))
      form.reset()
      setState({ kind: 'ok', text: 'Thank you. Your message was received.' })
    } catch (err) {
      setState({ kind: 'error', text: (err as Error).message })
    }
  }
  return (
    <form className="card" onSubmit={submit}>
      <Honeypot />
      <div className="two">
        <div>
          <label htmlFor="mn">Your name</label>
          <input id="mn" name="name" required maxLength={120} autoComplete="name" />
        </div>
        <div>
          <label htmlFor="me">Email</label>
          <input id="me" name="email" type="email" required maxLength={254} autoComplete="email" />
        </div>
      </div>
      <label htmlFor="mtopic">Topic</label>
      <select id="mtopic" name="topic" defaultValue={initialMessage ? MESSAGE_TOPICS[0] : undefined}>
        {MESSAGE_TOPICS.map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
      <label htmlFor="mm">Message</label>
      <textarea id="mm" name="message" required maxLength={5000} defaultValue={initialMessage} />
      <div className="form-actions">
        <button className="btn go" type="submit" disabled={state.kind === 'busy'}>
          Send message
        </button>
      </div>
      <Status state={state} />
    </form>
  )
}

function guessType(f: File): string {
  if (f.type) return f.type
  const ext = f.name.split('.').pop()?.toLowerCase()
  return ext === 'heic' ? 'image/heic' : ext === 'heif' ? 'image/heif' : ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg'
}

export function CommissionForm({ sizes, response }: { sizes: string[]; response: string }) {
  const [state, setState] = useState<State>({ kind: 'idle' })
  const fileRef = useRef<HTMLInputElement>(null)

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const fd = new FormData(form)
    const file = fileRef.current?.files?.[0]
    fd.delete('reference')
    let referenceToken = ''
    try {
      if (file) {
        if (file.size > 15 * 1024 * 1024) throw new Error('Reference images can be up to 15 MB. Try a smaller photo, or send without it.')
        setState({ kind: 'busy', text: 'Uploading your reference image…' })
        const contentType = guessType(file)
        const up = await postJson('/api/uploads/reference', { contentType, size: file.size })
        const { error } = await browserClient().storage.from('references').uploadToSignedUrl(up.path, up.token, file, { contentType })
        if (error) throw new Error('The reference image could not be uploaded. Try a JPG or PNG, or send without it.')
        referenceToken = up.referenceToken
      }
      setState({ kind: 'busy', text: 'Sending…' })
      await postJson('/api/commission', { ...Object.fromEntries(fd), referenceToken })
      form.reset()
      setState({ kind: 'ok', text: `Thank you. Your commission request was received. Neely will reply within ${response}.` })
    } catch (err) {
      setState({ kind: 'error', text: (err as Error).message })
    }
  }

  return (
    <form className="card" onSubmit={submit} style={{ marginTop: 20 }}>
      <h3>Request a commission</h3>
      <Honeypot />
      <div className="two">
        <div>
          <label htmlFor="cfn">Your name</label>
          <input id="cfn" name="name" required maxLength={120} autoComplete="name" />
        </div>
        <div>
          <label htmlFor="cfe">Email</label>
          <input id="cfe" name="email" type="email" required maxLength={254} autoComplete="email" />
        </div>
      </div>
      <div className="two">
        <div>
          <label htmlFor="cfp">Phone (optional)</label>
          <input id="cfp" name="phone" type="tel" maxLength={40} autoComplete="tel" />
        </div>
        <div>
          <label htmlFor="cft">Project type</label>
          <select id="cft" name="projectType">
            {PROJECT_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="two">
        <div>
          <label htmlFor="cfs">Approximate size</label>
          <select id="cfs" name="size">
            {sizes.map((s) => (
              <option key={s}>{s}</option>
            ))}
            <option>Custom or not sure</option>
          </select>
        </div>
        <div>
          <label htmlFor="cfb">Budget</label>
          <select id="cfb" name="budget">
            {BUDGETS.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </div>
      </div>
      <label htmlFor="cfd">Needed by (optional)</label>
      <input id="cfd" name="neededBy" type="date" />
      <label htmlFor="cfx">Tell Neely about your idea</label>
      <textarea id="cfx" name="message" required maxLength={5000} placeholder="Subject, colors, mood, where it will hang, any special meaning." />
      <label htmlFor="cfr">Reference image (optional)</label>
      <input id="cfr" name="reference" type="file" accept="image/*,.heic,.heif" ref={fileRef} aria-describedby="cfr-note" />
      <p className="note" id="cfr-note">
        A photo of the place, pet or flowers helps. JPG, PNG, WebP or iPhone photos up to 15 MB.
      </p>
      <div className="form-actions">
        <button className="btn go" type="submit" disabled={state.kind === 'busy'}>
          Send commission request
        </button>
      </div>
      <Status state={state} />
    </form>
  )
}
