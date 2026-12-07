'use client'
import { useSynced } from '@/lib/use-synced'
import { useState } from 'react'
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { deletePiece, reorderPieces, updatePiece, type PieceFields } from '@/app/studio/actions'
import { PIECE_STATUSES, centsToInput, kindLabel, parsePriceToCents, pieceHref } from '@/lib/format'
import { imageUrl } from '@/lib/image-urls'
import type { Piece } from '@/lib/types'
import ConfirmButton from './ConfirmButton'
import EditPiece from './EditPiece'
import Uploader from './Uploader'
import { useSave } from './SaveStatus'

function Row({
  p,
  index,
  count,
  onChange,
  onMove,
  onEdit,
  onDelete,
}: {
  p: Piece
  index: number
  count: number
  onChange: (f: Partial<PieceFields>) => void
  onMove: (dir: -1 | 1) => void
  onEdit: () => void
  onDelete: () => void
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: p.id })
  const [title, setTitle] = useSynced(p.title)
  const [price, setPrice] = useSynced(centsToInput(p.price_cents))
  const id = (n: string) => `w-${p.id}-${n}`

  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={'witem' + (isDragging ? ' dragging' : '')}>
      <div className="grip">
        <button type="button" className="btn alt sm handle" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={`Reorder ${p.title}. Press space, then arrow keys.`}>
          ⠿
        </button>
        <button type="button" className="btn alt sm" onClick={() => onMove(-1)} disabled={index === 0} aria-label={`Move ${p.title} up`}>
          ↑
        </button>
        <button type="button" className="btn alt sm" onClick={() => onMove(1)} disabled={index === count - 1} aria-label={`Move ${p.title} down`}>
          ↓
        </button>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="thumb" src={imageUrl(p.image_path, 480, 'webp')} alt="" loading="lazy" />
      <div className="fields">
        <div>
          <label className="mini" htmlFor={id('t')}>
            Title <span className="kind">· {kindLabel(p.kind)}</span>
          </label>
          <input id={id('t')} value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => title !== p.title && onChange({ title })} />
        </div>
        <div className="r2">
          <div>
            <label className="mini" htmlFor={id('p')}>
              Price ($)
            </label>
            <input
              id={id('p')}
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              onBlur={() => parsePriceToCents(price) !== p.price_cents && onChange({ price })}
            />
          </div>
          <div>
            <label className="mini" htmlFor={id('s')}>
              Status
            </label>
            <select id={id('s')} value={p.status} onChange={(e) => onChange({ status: e.target.value as Piece['status'] })}>
              {PIECE_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mini" htmlFor={id('v')}>
              Shown
            </label>
            <select id={id('v')} value={p.published ? '1' : '0'} onChange={(e) => onChange({ published: e.target.value === '1' })}>
              <option value="1">Published</option>
              <option value="0">Draft</option>
            </select>
          </div>
          <label className="check" style={{ margin: 0 }}>
            <input type="checkbox" checked={p.featured} onChange={(e) => onChange({ featured: e.target.checked })} /> Featured
          </label>
        </div>
      </div>
      <div className="actions">
        <button type="button" className="btn alt sm" onClick={onEdit}>
          Edit
        </button>
        {p.published && (
          <a className="btn alt sm" href={pieceHref(p)} target="_blank" rel="noreferrer">
            View
          </a>
        )}
        <ConfirmButton label="Delete" confirmLabel="Really delete?" ariaLabel={`Delete ${p.title}`} onConfirm={onDelete} />
      </div>
    </li>
  )
}

export default function WorkManager({ initial }: { initial: Piece[] }) {
  const save = useSave()
  const [items, setItems] = useSynced(initial)
  const [editing, setEditing] = useState<string | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))

  async function change(p: Piece, f: Partial<PieceFields>) {
    const before = items
    const local: Partial<Piece> = { ...f } as Partial<Piece>
    if ('price' in f) {
      delete (local as Record<string, unknown>).price
      local.price_cents = parsePriceToCents(f.price)
    }
    setItems((l) => l.map((x) => (x.id === p.id ? { ...x, ...local } : x)))
    const r = await save(updatePiece(p.id, f))
    if (!r.ok) setItems(before)
  }

  async function reorder(next: Piece[]) {
    const before = items
    setItems(next)
    const r = await save(reorderPieces(next.map((x) => x.id)), 'Order saved')
    if (!r.ok) setItems(before)
  }

  function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return
    const from = items.findIndex((x) => x.id === e.active.id)
    const to = items.findIndex((x) => x.id === e.over!.id)
    reorder(arrayMove(items, from, to))
  }

  async function remove(p: Piece) {
    const before = items
    setItems((l) => l.filter((x) => x.id !== p.id))
    const r = await save(deletePiece(p.id), 'Deleted')
    if (!r.ok) setItems(before)
  }

  const editPiece = items.find((x) => x.id === editing) ?? null

  return (
    <>
      <Uploader />
      <h2 style={{ fontSize: '1.3rem', marginTop: 32 }}>All work</h2>
      <p className="note">Drag ⠿ or use the arrows to set the order shown in the gallery. Changes save automatically.</p>
      {items.length === 0 ? (
        <div className="empty">No work yet. Add your first painting above.</div>
      ) : (
        <DndContext id="work-list" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={items.map((x) => x.id)} strategy={verticalListSortingStrategy}>
            <ul className="wlist">
              {items.map((p, i) => (
                <Row
                  key={p.id}
                  p={p}
                  index={i}
                  count={items.length}
                  onChange={(f) => change(p, f)}
                  onMove={(d) => reorder(arrayMove(items, i, i + d))}
                  onEdit={() => setEditing(p.id)}
                  onDelete={() => remove(p)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
      <EditPiece
        piece={editPiece}
        onClose={() => setEditing(null)}
        onSaved={(updated) => setItems((l) => l.map((x) => (x.id === updated.id ? updated : x)))}
      />
    </>
  )
}
