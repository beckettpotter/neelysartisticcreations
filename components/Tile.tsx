import Link from 'next/link'
import Picture from './Picture'
import { formatPrice, pieceHref, statusLabel } from '@/lib/format'
import type { PublicPiece } from '@/lib/types'

export function StatusTag({ status }: { status: PublicPiece['status'] }) {
  if (status === 'available') return null
  return <span className={`tag ${status}`}>{statusLabel(status)}</span>
}

export const GRID_SIZES = '(max-width: 560px) calc(100vw - 60px), (max-width: 860px) 45vw, 340px'

export default function Tile({ piece, onOpen, heading = 3 }: { piece: PublicPiece; onOpen?: (e: React.MouseEvent<HTMLAnchorElement>) => void; heading?: 2 | 3 }) {
  const price = formatPrice(piece.price_cents)
  const H = heading === 2 ? 'h2' : 'h3'
  return (
    <Link className="tile" href={pieceHref(piece)} onClick={onOpen} scroll={false} prefetch={false}>
      <Picture path={piece.image_path} width={piece.image_width} height={piece.image_height} alt={piece.alt_text || piece.title} sizes={GRID_SIZES} />
      <H className="tile-title">
        {piece.title}
        <StatusTag status={piece.status} />
      </H>
      <small>
        {piece.subject}
        {piece.subject && piece.size ? ' · ' : ''}
        {piece.size}
      </small>
      {price && <div className="price">{price}</div>}
    </Link>
  )
}
