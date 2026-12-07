'use client'
import { useState } from 'react'
import Link from 'next/link'
import Zoom from './Zoom'
import Modal from './Modal'
import Checkout from './Checkout'
import { StatusTag } from './Tile'
import { formatPrice, paragraphs } from '@/lib/format'
import type { PublicPiece } from '@/lib/types'

export function canBuy(p: PublicPiece, zelleOn: boolean): boolean {
  return zelleOn && p.status === 'available' && (p.price_cents ?? 0) > 0
}

/** Piece details, used both in the lightbox and on the piece's own page. */
export default function PieceView({ piece, zelleOn, headingLevel = 1, priority }: { piece: PublicPiece; zelleOn: boolean; headingLevel?: 1 | 2; priority?: boolean }) {
  const [buying, setBuying] = useState(false)
  const price = formatPrice(piece.price_cents)
  const buy = canBuy(piece, zelleOn)
  const H = headingLevel === 1 ? 'h1' : 'h2'
  const ask = `/contact?piece=${encodeURIComponent(piece.slug)}`
  return (
    <div className="detail">
      <Zoom path={piece.image_path} width={piece.image_width} height={piece.image_height} alt={piece.alt_text || piece.title} priority={priority} />
      <div>
        <H style={headingLevel === 1 ? { fontSize: 'clamp(1.8rem, 4vw, 2.4rem)' } : undefined}>{piece.title}</H>
        {paragraphs(piece.description).map((lines, i) => (
          <p key={i} style={{ marginTop: i === 0 ? 10 : 0 }}>
            {lines.join(' ')}
          </p>
        ))}
        <p className="meta">{[piece.subject, piece.size, piece.year].filter(Boolean).join(' · ')}</p>
        <p>
          {price && (
            <span className="price" style={{ fontSize: '1.3rem' }}>
              {price}
            </span>
          )}
          <StatusTag status={piece.status} />
        </p>
        <div className="actions">
          {buy ? (
            <>
              <button type="button" className="btn go" onClick={() => setBuying(true)}>
                Buy with Zelle · {price}
              </button>
              <Link className="btn alt" href={ask}>
                Ask a question
              </Link>
            </>
          ) : (
            <Link className="btn go" href={ask}>
              Ask about this piece
            </Link>
          )}
        </div>
      </div>
      <Modal open={buying} onClose={() => setBuying(false)} label="Pay with Zelle" narrow>
        <Checkout piece={piece} />
      </Modal>
    </div>
  )
}
