'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { addMember, deleteSubscriber, removeMember } from '@/app/studio/actions'
import { formatDate } from '@/lib/format'
import type { Member, Subscriber } from '@/lib/types'
import ConfirmButton from './ConfirmButton'
import { useSave } from './SaveStatus'

export function Members({ members, me }: { members: Member[]; me: string }) {
  const save = useSave()
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [created, setCreated] = useState<{ email: string; tempPassword?: string } | null>(null)
  return (
    <>
      <ul className="plain">
        {members.map((m) => (
          <li key={m.user_id} className="row" style={{ justifyContent: 'space-between', alignItems: 'center', margin: '6px 0' }}>
            <span>
              <b>{m.email}</b>
              {m.user_id === me ? ' (you)' : ''}
              <br />
              <span className="note">
                Last signed in: <time suppressHydrationWarning>{m.last_sign_in_at ? formatDate(m.last_sign_in_at) : 'never'}</time>
              </span>
            </span>
            {m.user_id !== me && (
              <ConfirmButton
                label="Remove"
                confirmLabel={`Really remove ${m.email}?`}
                onConfirm={async () => (await save(removeMember(m.user_id), 'Member removed')).ok && router.refresh()}
              />
            )}
          </li>
        ))}
      </ul>
      <form
        className="row"
        style={{ alignItems: 'flex-end', marginTop: 10 }}
        onSubmit={async (e) => {
          e.preventDefault()
          setCreated(null)
          const r = await save(addMember(email), 'Member added')
          if (r.ok && r.data) {
            setCreated(r.data)
            setEmail('')
            router.refresh()
          }
        }}
      >
        <div style={{ flex: '1 1 220px' }}>
          <label htmlFor="mem-email">Add someone by email</label>
          <input id="mem-email" type="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <button className="btn alt" type="submit">
          Give access
        </button>
      </form>
      {created && (
        <p className="ok" role="status" style={{ marginTop: 10 }}>
          {created.email} can now sign in to the studio.
          {created.tempPassword ? (
            <>
              {' '}
              Their temporary password (shown only now) is <code>{created.tempPassword}</code>. Share it privately and ask them to change it under Settings, Account.
            </>
          ) : (
            ' They already had an account, so they use their existing password.'
          )}
        </p>
      )}
      <p className="note">Everyone listed here can change everything in the studio, including orders and payment details.</p>
    </>
  )
}

export function Subscribers({ list }: { list: Subscriber[] }) {
  const save = useSave()
  const router = useRouter()
  if (list.length === 0) return <p className="note">Nobody has signed up yet.</p>
  return (
    <>
      <p>
        {list.length} {list.length === 1 ? 'person has' : 'people have'} signed up.{' '}
        <a className="btn alt sm" href="/studio/subscribers.csv" download>
          Download as a spreadsheet (CSV)
        </a>
      </p>
      <ul className="plain">
        {list.map((s) => (
          <li key={s.id} className="row" style={{ justifyContent: 'space-between', alignItems: 'center', margin: '4px 0' }}>
            <span>
              {s.email} <span className="note">· <time suppressHydrationWarning>{formatDate(s.created_at)}</time></span>
            </span>
            <ConfirmButton label="Remove" confirmLabel="Really remove?" onConfirm={async () => (await save(deleteSubscriber(s.id), 'Removed')).ok && router.refresh()} />
          </li>
        ))}
      </ul>
    </>
  )
}
