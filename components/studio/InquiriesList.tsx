'use client'
import { useSynced } from '@/lib/use-synced'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { deleteInquiry, updateInquiry } from '@/app/studio/actions'
import { COMMISSION_STATUSES, MESSAGE_STATUSES, formatDate } from '@/lib/format'
import type { Inquiry } from '@/lib/types'
import ConfirmButton from './ConfirmButton'
import { useSave } from './SaveStatus'

type Item = Inquiry & { refUrl?: string }
const FILTERS = ['All', 'Messages', 'Commissions', 'New'] as const

function Notes({ q, onSave }: { q: Item; onSave: (notes: string) => void }) {
  const [v, setV] = useState(q.notes)
  return (
    <>
      <label htmlFor={`n-${q.id}`}>Private notes</label>
      <textarea id={`n-${q.id}`} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== q.notes && onSave(v)} style={{ minHeight: 70 }} />
    </>
  )
}

export default function InquiriesList({ initial }: { initial: Item[] }) {
  const save = useSave()
  const router = useRouter()
  const [items, setItems] = useSynced(initial)
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All')

  async function patch(q: Item, p: { status?: string; notes?: string }) {
    const before = items
    setItems((l) => l.map((x) => (x.id === q.id ? { ...x, ...p } : x)))
    const r = await save(updateInquiry(q.id, p))
    if (!r.ok) setItems(before)
    else if (p.status) router.refresh()
  }
  async function remove(q: Item) {
    const before = items
    setItems((l) => l.filter((x) => x.id !== q.id))
    const r = await save(deleteInquiry(q.id), 'Deleted')
    if (!r.ok) setItems(before)
    else router.refresh()
  }

  const shown = items.filter(
    (q) => filter === 'All' || (filter === 'Messages' && q.type === 'message') || (filter === 'Commissions' && q.type === 'commission') || (filter === 'New' && q.status === 'New'),
  )

  return (
    <>
      <div className="chips" role="group" aria-label="Filter inquiries">
        {FILTERS.map((f) => (
          <button key={f} type="button" className="chip" aria-pressed={f === filter} onClick={() => setFilter(f)}>
            {f}
          </button>
        ))}
      </div>
      {!shown.length && <div className="empty">No inquiries here yet. Messages and commission requests from the Contact page appear in this list.</div>}
      {shown.map((q) => {
        const rows: [string, string | null][] =
          q.type === 'commission'
            ? [
                ['Project', q.project_type],
                ['Size', q.size],
                ['Budget', q.budget],
                ['Needed by', q.needed_by],
                ['Phone', q.phone],
                ['Details', q.message],
              ]
            : [
                ['Topic', q.topic],
                ['Message', q.message],
              ]
        const statuses = q.type === 'commission' ? COMMISSION_STATUSES : MESSAGE_STATUSES
        const subject = q.type === 'commission' ? 'Your commission request' : q.topic || 'Your message'
        return (
          <article className="inq" key={q.id} aria-labelledby={`q-${q.id}`}>
            <div className="row between">
              <h2 id={`q-${q.id}`}>
                {q.type === 'commission' ? 'Commission request' : 'Message'} from {q.name}
              </h2>
              <div>
                <label className="sr-only" htmlFor={`qs-${q.id}`}>
                  Status
                </label>
                <select id={`qs-${q.id}`} value={q.status} onChange={(e) => patch(q, { status: e.target.value })} style={{ width: 'auto' }}>
                  {statuses.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="note">
              <time dateTime={q.created_at} suppressHydrationWarning>
                {formatDate(q.created_at)}
              </time>{}
              · {q.email}
            </div>
            <dl>
              {rows
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} style={{ display: 'contents' }}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
            </dl>
            {q.refUrl && (
              <a href={q.refUrl} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={q.refUrl} alt={`Reference image from ${q.name}`} />
              </a>
            )}
            <Notes q={q} onSave={(notes) => patch(q, { notes })} />
            <div className="form-actions">
              <a className="btn alt sm" href={`mailto:${q.email}?subject=${encodeURIComponent('Re: ' + subject)}`}>
                Reply by email
              </a>
              <ConfirmButton label="Delete" confirmLabel="Really delete?" ariaLabel={`Delete inquiry from ${q.name}`} onConfirm={() => remove(q)} />
            </div>
          </article>
        )
      })}
    </>
  )
}
