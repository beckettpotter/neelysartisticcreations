'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import Tile from './Tile'
import Modal from './Modal'
import PieceView from './PieceView'
import { pieceHref } from '@/lib/format'
import type { PublicPiece } from '@/lib/types'

/**
 * Masonry grid with subject filter chips. Selecting a piece opens it in a lightbox and puts its own
 * URL in the address bar; the link still works as a normal page without JavaScript or when shared.
 */
export default function PieceBrowser({
  pieces,
  zelleOn,
  chips = true,
  emptyText = 'Nothing here yet. Please check back soon.',
  tileHeading = 3,
}: {
  tileHeading?: 2 | 3
  pieces: PublicPiece[]
  zelleOn: boolean
  chips?: boolean
  emptyText?: string
}) {
  const [filter, setFilter] = useState('All')
  const [openId, setOpenId] = useState<string | null>(null)
  const subjects = useMemo(() => {
    const out: string[] = []
    for (const p of pieces) if (p.subject && !out.includes(p.subject)) out.push(p.subject)
    return out
  }, [pieces])
  const active = subjects.includes(filter) ? filter : 'All'
  const shown = active === 'All' ? pieces : pieces.filter((p) => p.subject === active)
  const open = pieces.find((p) => p.id === openId) ?? null

  const onOpen = useCallback((p: PublicPiece) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    setOpenId(p.id)
    window.history.pushState({ ...window.history.state, lightbox: p.slug }, '', pieceHref(p))
  }, [])

  const close = useCallback(() => {
    setOpenId(null)
    if (window.history.state?.lightbox) window.history.back()
  }, [])

  useEffect(() => {
    const onPop = () => {
      if (!window.history.state?.lightbox) setOpenId(null)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  return (
    <>
      {chips && subjects.length > 0 && (
        <div className="chips" role="group" aria-label="Filter by subject">
          {['All', ...subjects].map((s) => (
            <button key={s} type="button" className="chip" aria-pressed={s === active} onClick={() => setFilter(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      {shown.length ? (
        <div className="grid">
          {shown.map((p) => (
            <Tile key={p.id} piece={p} onOpen={onOpen(p)} heading={tileHeading} />
          ))}
        </div>
      ) : (
        <div className="empty">{emptyText}</div>
      )}
      <Modal open={!!open} onClose={close} label={open ? open.title : 'Details'}>
        {open && <PieceView piece={open} zelleOn={zelleOn} headingLevel={2} />}
      </Modal>
    </>
  )
}
