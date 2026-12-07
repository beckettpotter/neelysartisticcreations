import Divider from './Divider'
import PieceBrowser from './PieceBrowser'
import type { PublicPiece } from '@/lib/types'

export default function CollectionPage({ title, lead, pieces, zelleOn }: { title: string; lead: string; pieces: PublicPiece[]; zelleOn: boolean }) {
  return (
    <>
      <h1 style={{ fontSize: 'clamp(1.6rem, 3.6vw, 2.1rem)' }}>{title}</h1>
      <p className="lead" style={{ marginTop: 6 }}>
        {lead}
      </p>
      <Divider />
      <PieceBrowser pieces={pieces} zelleOn={zelleOn} tileHeading={2} />
    </>
  )
}
