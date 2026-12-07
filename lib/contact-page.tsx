import ContactDetails from '@/components/ContactDetails'
import { CommissionForm, MessageForm } from '@/components/ContactForms'
import Tabs from '@/components/Tabs'
import { getPublishedBySlug } from './pieces'
import { getSiteSettings } from './settings'
import { paragraphs } from './format'
import type { SiteSettings } from './types'

function CommissionInfo({ s }: { s: SiteSettings }) {
  const c = s.comm
  const deposit = Number(c.deposit) > 0 ? `A ${c.deposit}% deposit by Zelle secures your place in the schedule.` : 'A deposit may be requested before work begins.'
  const steps: [string, string][] = [
    ['Inquiry', 'Share your idea, size, budget and timing using the request form below.'],
    ['Consultation', `Neely replies by email within ${s.contact.response} to discuss the subject, palette and a written quote.`],
    ['Deposit', deposit],
    ['Painting', `Neely paints your piece. Typical turnaround: ${c.lead}.`],
    ['Delivery', 'The balance is paid, then the painting ships or is collected.'],
  ]
  return (
    <>
      <div className="row between">
        <h2 style={{ fontSize: '1.5rem', margin: 0 }}>Commissions</h2>
        <span className={'status ' + (c.open ? 'open' : 'closed')}>{c.open ? 'Open' : 'Closed'}</span>
      </div>
      <p className="lead" style={{ marginTop: 8 }}>
        {c.intro}
      </p>
      <h3 style={{ marginTop: 20 }}>How it works</h3>
      <ol className="steps2">
        {steps.map(([t, d]) => (
          <li key={t}>
            <b>{t}</b>
            {d}
          </li>
        ))}
      </ol>
      {c.sizes.length > 0 && (
        <>
          <h3>Starting prices</h3>
          <table className="plain" style={{ marginTop: 10 }}>
            <thead>
              <tr>
                <th scope="col">Size</th>
                <th scope="col">Starting at</th>
              </tr>
            </thead>
            <tbody>
              {c.sizes.map((r, i) => (
                <tr key={i}>
                  <td>{r.size}</td>
                  <td>${r.from}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="note" style={{ marginTop: 8 }}>
            Final pricing depends on subject, detail and size. You will receive a written quote before any deposit.
          </p>
        </>
      )}
      <h3 style={{ marginTop: 20 }}>Terms</h3>
      <div style={{ marginTop: 8 }}>
        {paragraphs(c.terms).map((lines, i) => (
          <p key={i}>{lines.join(' ')}</p>
        ))}
      </div>
      {c.open ? (
        <CommissionForm sizes={c.sizes.map((r) => r.size)} response={s.contact.response} />
      ) : (
        <p className="card" style={{ marginTop: 20 }}>
          Commissions are not open right now. Use the Send a message tab to ask about the waiting list.
        </p>
      )}
    </>
  )
}

export async function ContactPage({ tab, pieceSlug }: { tab: 'message' | 'commission'; pieceSlug?: string }) {
  const s = await getSiteSettings()
  const piece = pieceSlug ? await getPublishedBySlug(pieceSlug) : null
  const initialMessage = piece ? `I would like to ask about "${piece.title}".` : ''
  const tabs = [
    { id: 'message', label: 'Send a message', panel: <MessageForm initialMessage={initialMessage} /> },
    ...(s.show.commissions ? [{ id: 'commission', label: 'Commissions', panel: <CommissionInfo s={s} /> }] : []),
  ]
  return (
    <>
      <h1 style={{ fontSize: 'clamp(1.6rem, 3.6vw, 2.1rem)' }}>Contact</h1>
      <p className="lead" style={{ marginTop: 6 }}>
        Questions about a piece, a purchase or a custom commission: reach out below.
      </p>
      <div className="cgrid">
        <ContactDetails c={s.contact} />
        <Tabs tabs={tabs} initial={tab} label="Contact options" />
      </div>
    </>
  )
}
