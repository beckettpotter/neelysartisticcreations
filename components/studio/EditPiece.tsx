'use client'
import { useState } from 'react'
import Modal from '@/components/Modal'
import { createUploadUrl, replacePieceImage, updatePiece, type PieceFields } from '@/app/studio/actions'
import { PIECE_STATUSES, centsToInput, parsePriceToCents } from '@/lib/format'
import { imageUrl } from '@/lib/image-urls'
import { ACCEPT, guessImageType, uploadToSigned } from '@/lib/upload-client'
import type { Piece } from '@/lib/types'
import { useSave } from './SaveStatus'

function Form({ piece, onDone, onSaved }: { piece: Piece; onDone: () => void; onSaved: (p: Piece) => void }) {
  const save = useSave()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const f: PieceFields = {
      title: String(fd.get('title')),
      kind: fd.get('kind') as PieceFields['kind'],
      price: String(fd.get('price')),
      status: fd.get('status') as PieceFields['status'],
      subject: String(fd.get('subject')),
      size: String(fd.get('size')),
      year: String(fd.get('year')),
      published: fd.get('published') === '1',
      description: String(fd.get('description')),
      alt_text: String(fd.get('alt')),
      featured: fd.get('featured') === 'on',
    }
    if (f.published && !f.alt_text.trim()) return setError('Alt text is required to publish.')
    setError('')
    let updated: Piece = { ...piece, ...f, price_cents: parsePriceToCents(f.price) } as Piece
    const file = (fd.get('image') as File | null) ?? null
    if (file && file.size > 0) {
      setBusy('Uploading the new image…')
      try {
        const u = await createUploadUrl({ contentType: guessImageType(file), size: file.size })
        if (!u.ok) throw new Error(u.error)
        await uploadToSigned('originals', u.data!.path, u.data!.token, file)
        setBusy('Processing the new image…')
        const r = await save(replacePieceImage(piece.id, u.data!.path), 'Image replaced')
        if (!r.ok) throw new Error(r.error)
        updated = { ...updated, ...r.data! }
      } catch (err) {
        setBusy('')
        return setError((err as Error).message)
      }
    }
    setBusy('Saving…')
    const r = await save(updatePiece(piece.id, f))
    setBusy('')
    if (!r.ok) return setError(r.error)
    onSaved(updated)
    onDone()
  }

  return (
    <form onSubmit={submit}>
      <h2>Edit piece</h2>
      <div className="row" style={{ alignItems: 'flex-start', margin: '10px 0' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageUrl(piece.image_path, 480, 'webp')} alt="" style={{ width: 110, borderRadius: 4 }} />
        <div style={{ flex: 1, minWidth: 200 }}>
          <label htmlFor="ed-img">Replace image (optional)</label>
          <input id="ed-img" name="image" type="file" accept={ACCEPT} />
        </div>
      </div>
      <div className="two">
        <div>
          <label htmlFor="ed-title">Title</label>
          <input id="ed-title" name="title" defaultValue={piece.title} required maxLength={200} />
        </div>
        <div>
          <label htmlFor="ed-kind">Type</label>
          <select id="ed-kind" name="kind" defaultValue={piece.kind}>
            <option value="watercolor">Watercolor</option>
            <option value="card">Inspiration / greeting card</option>
          </select>
        </div>
        <div>
          <label htmlFor="ed-price">Price ($)</label>
          <input id="ed-price" name="price" inputMode="decimal" defaultValue={centsToInput(piece.price_cents)} />
        </div>
        <div>
          <label htmlFor="ed-status">Status</label>
          <select id="ed-status" name="status" defaultValue={piece.status}>
            {PIECE_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="ed-subject">Subject</label>
          <input id="ed-subject" name="subject" defaultValue={piece.subject} />
        </div>
        <div>
          <label htmlFor="ed-size">Size</label>
          <input id="ed-size" name="size" defaultValue={piece.size} />
        </div>
        <div>
          <label htmlFor="ed-year">Year</label>
          <input id="ed-year" name="year" defaultValue={piece.year} />
        </div>
        <div>
          <label htmlFor="ed-pub">Visibility</label>
          <select id="ed-pub" name="published" defaultValue={piece.published ? '1' : '0'}>
            <option value="1">Published</option>
            <option value="0">Draft</option>
          </select>
        </div>
      </div>
      <label htmlFor="ed-desc">Description</label>
      <textarea id="ed-desc" name="description" defaultValue={piece.description} maxLength={5000} />
      <label htmlFor="ed-alt">Alt text (required to publish)</label>
      <input id="ed-alt" name="alt" defaultValue={piece.alt_text} maxLength={500} />
      <label className="check">
        <input type="checkbox" name="featured" defaultChecked={piece.featured} /> Feature on the home page
      </label>
      <p className="note">Web address: /{piece.kind === 'card' ? 'cards' : 'gallery'}/{piece.slug} (stays the same if you change the title, so shared links keep working).</p>
      <div className="form-actions">
        <button className="btn go" type="submit" disabled={!!busy}>
          {busy || 'Save changes'}
        </button>
      </div>
      <p className="err" role="alert">
        {error}
      </p>
    </form>
  )
}

export default function EditPiece({ piece, onClose, onSaved }: { piece: Piece | null; onClose: () => void; onSaved: (p: Piece) => void }) {
  return (
    <Modal open={!!piece} onClose={onClose} label="Edit piece" narrow>
      {piece && <Form key={piece.id} piece={piece} onDone={onClose} onSaved={onSaved} />}
    </Modal>
  )
}
