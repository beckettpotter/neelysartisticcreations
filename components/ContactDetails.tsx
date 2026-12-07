import { safeUrl } from '@/lib/format'
import type { SiteSettings } from '@/lib/types'

export default function ContactDetails({ c }: { c: SiteSettings['contact'] }) {
  const social = (
    [
      ['Instagram', c.instagram],
      ['Facebook', c.facebook],
      ['Pinterest', c.pinterest],
    ] as const
  ).filter(([, u]) => safeUrl(u))
  return (
    <aside className="card" aria-label="Contact details">
      <dl className="dl2">
        {c.email && (
          <>
            <dt>Email</dt>
            <dd>
              <a href={`mailto:${c.email}`}>{c.email}</a>
            </dd>
          </>
        )}
        {c.phone && (
          <>
            <dt>Phone</dt>
            <dd>
              <a href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}>{c.phone}</a>
            </dd>
          </>
        )}
        {c.location && (
          <>
            <dt>Studio</dt>
            <dd>{c.location}</dd>
          </>
        )}
        {c.hours && (
          <>
            <dt>Hours</dt>
            <dd>{c.hours}</dd>
          </>
        )}
        {c.response && (
          <>
            <dt>Reply time</dt>
            <dd>Usually within {c.response}</dd>
          </>
        )}
        {social.length > 0 && (
          <>
            <dt>Follow</dt>
            <dd>
              {social.map(([label, u], i) => (
                <span key={label}>
                  {i > 0 && ' · '}
                  <a href={safeUrl(u)} rel="noopener noreferrer me" target="_blank">
                    {label}
                  </a>
                </span>
              ))}
            </dd>
          </>
        )}
      </dl>
    </aside>
  )
}
