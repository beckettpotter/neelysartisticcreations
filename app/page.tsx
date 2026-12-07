import Link from 'next/link'
import Divider from '@/components/Divider'
import Picture from '@/components/Picture'
import PieceBrowser from '@/components/PieceBrowser'
import { getPublishedPieces } from '@/lib/pieces'
import { getPublicFlags, getSiteSettings } from '@/lib/settings'
import { pieceHref } from '@/lib/format'

export default async function HomePage() {
  const [s, all, flags] = await Promise.all([getSiteSettings(), getPublishedPieces(), getPublicFlags()])
  // Cards leave the featured pool when the Cards page is hidden.
  const visible = all.filter((p) => s.show.cards || p.kind !== 'card')
  const featured = visible.filter((p) => p.featured)
  const pool = featured.length ? featured : visible
  const hero = pool[0]
  const c = s.comm
  const from = c.sizes[0]?.from

  return (
    <>
      <section className="hero">
        <div>
          <h1>{s.heroTitle}</h1>
          <p style={{ marginTop: 14 }}>{s.heroText}</p>
          <div className="actions">
            <Link className="btn go" href="/gallery">
              View the gallery
            </Link>
            {s.show.cards && (
              <Link className="btn alt" href="/cards">
                Cards
              </Link>
            )}
          </div>
        </div>
        {hero && (
          <Link className="frame" href={pieceHref(hero)} aria-label={`${hero.title}: view details`}>
            <Picture
              path={hero.image_path}
              width={hero.image_width}
              height={hero.image_height}
              alt={hero.alt_text || hero.title}
              sizes="(max-width: 760px) calc(100vw - 60px), 480px"
              priority
            />
          </Link>
        )}
      </section>

      {s.show.commissions && (
        <div className="strip">
          <div>
            <b>Commissions {c.open ? 'are open' : 'are currently closed'}</b>
            <div className="note">
              {c.open
                ? `Custom watercolors${from ? ` from $${from}` : ''}. Typical turnaround: ${c.lead}.`
                : 'Contact Neely to join the waiting list.'}
            </div>
          </div>
          <Link className={'btn ' + (c.open ? 'go' : 'alt')} href={c.open ? '/commissions' : '/contact'}>
            {c.open ? 'Start a commission' : 'Get in touch'}
          </Link>
        </div>
      )}

      <Divider style={{ marginTop: 34 }} />
      <h2>Recent work</h2>
      <PieceBrowser pieces={pool.slice(0, 6)} zelleOn={flags.zelleOn} chips={false} emptyText="New work is on its way." />
    </>
  )
}
