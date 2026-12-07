'use client'
import { useState } from 'react'
import { Honeypot, postJson, Status, type State } from './ContactForms'

/** Footer email-list signup, shown only when the owner turns it on in the studio. */
export default function Newsletter({ title, text }: { title: string; text: string }) {
  const [state, setState] = useState<State>({ kind: 'idle' })
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    setState({ kind: 'busy', text: 'Adding you…' })
    try {
      await postJson('/api/subscribe', Object.fromEntries(new FormData(form)))
      form.reset()
      setState({ kind: 'ok', text: 'Thank you. You are on the list.' })
    } catch (err) {
      setState({ kind: 'error', text: (err as Error).message })
    }
  }
  return (
    <section className="newsletter" aria-labelledby={title ? "nl-h" : undefined} aria-label={title ? undefined : "Email list"}>
      {title && <h2 id="nl-h">{title}</h2>}
      {text && <p className="note">{text}</p>}
      <form onSubmit={submit}>
        <Honeypot />
        <div>
          <label htmlFor="nl-email">Email</label>
          <input id="nl-email" name="email" type="email" required maxLength={254} autoComplete="email" />
        </div>
        <button className="btn go" type="submit" disabled={state.kind === 'busy'}>
          Sign up
        </button>
      </form>
      <Status state={state} />
    </section>
  )
}
