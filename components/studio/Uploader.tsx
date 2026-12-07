'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createPieceFromUpload, createUploadUrl, type PieceFields } from '@/app/studio/actions'
import { ACCEPT, guessImageType, uploadToSigned } from '@/lib/upload-client'
import { PIECE_STATUSES } from '@/lib/format'
import { useSave } from './SaveStatus'

interface Staged {
  key: string
  file: File
  preview: string | null
  progress: number
  uploadPath: string | null
  uploadError: string
  upload: Promise<string>
  fields: PieceFields
}

function titleFromName(name: string) {
  const t = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
  return /^(img|dsc|pxl|photo)\s?\d+/i.test(t) ? '' : t
}

export default function Uploader() {
  const router = useRouter()
  const save = useSave()
  const [staged, setStaged] = useState<Staged[]>([])
  const [over, setOver] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState('')
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => () => staged.forEach((s) => s.preview && URL.revokeObjectURL(s.preview)), []) // eslint-disable-line react-hooks/exhaustive-deps

  const patch = (key: string, p: Partial<Staged>) => setStaged((list) => list.map((s) => (s.key === key ? { ...s, ...p } : s)))
  const patchFields = (key: string, f: Partial<PieceFields>) => setStaged((list) => list.map((s) => (s.key === key ? { ...s, fields: { ...s.fields, ...f } } : s)))

  function addFiles(files: FileList | File[]) {
    setError('')
    setDone('')
    const added: Staged[] = []
    for (const file of Array.from(files)) {
      const type = guessImageType(file)
      if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(type)) {
        setError(`Skipped "${file.name}": use JPG, PNG, WebP or iPhone (HEIC) photos.`)
        continue
      }
      if (file.size > 30 * 1024 * 1024) {
        setError(`Skipped "${file.name}": images can be up to 30 MB.`)
        continue
      }
      const key = Math.random().toString(36).slice(2)
      // Browsers other than Safari cannot show HEIC; the preview just says so.
      const preview = /heic|heif/.test(type) ? null : URL.createObjectURL(file)
      const upload = (async () => {
        const r = await createUploadUrl({ contentType: type, size: file.size })
        if (!r.ok) throw new Error(r.error)
        await uploadToSigned('originals', r.data!.path, r.data!.token, file, (p) => patch(key, { progress: p }))
        patch(key, { uploadPath: r.data!.path, progress: 1 })
        return r.data!.path
      })()
      upload.catch((e: Error) => patch(key, { uploadError: e.message }))
      added.push({
        key,
        file,
        preview,
        progress: 0,
        uploadPath: null,
        uploadError: '',
        upload,
        fields: {
          title: titleFromName(file.name),
          kind: 'watercolor',
          price: '',
          subject: '',
          size: '',
          year: String(new Date().getFullYear()),
          status: 'available',
          description: '',
          alt_text: '',
          published: true,
          featured: false,
        },
      })
    }
    setStaged((list) => [...list, ...added])
  }

  async function commit(publish: boolean) {
    if (publish) {
      const missing = staged.filter((s) => !s.fields.alt_text.trim())
      if (missing.length) {
        setError(`Add alt text to ${missing.length === 1 ? 'the piece' : `all ${missing.length} pieces`} before publishing (it describes the image for people who cannot see it). Or save as drafts.`)
        return
      }
    }
    setBusy(true)
    setError('')
    let ok = 0
    const failed: string[] = []
    for (const s of staged) {
      try {
        const path = await s.upload
        const r = await save(createPieceFromUpload(path, { ...s.fields, published: publish }), publish ? 'Published' : 'Saved as draft')
        if (!r.ok) throw new Error(r.error)
        ok++
        if (s.preview) URL.revokeObjectURL(s.preview)
        setStaged((list) => list.filter((x) => x.key !== s.key))
      } catch (e) {
        failed.push(`${s.fields.title || s.file.name}: ${(e as Error).message}`)
      }
    }
    setBusy(false)
    if (ok) setDone(`${publish ? 'Published' : 'Saved as drafts'}: ${ok} piece${ok === 1 ? '' : 's'}.${publish ? ' They are live in the gallery now.' : ''}`)
    if (failed.length) setError(failed.join(' '))
    router.refresh()
  }

  return (
    <section aria-labelledby="add-h">
      <h2 id="add-h" style={{ fontSize: '1.3rem' }}>
        Add new work
      </h2>
      <button
        type="button"
        className={'drop' + (over ? ' over' : '')}
        style={{ marginTop: 10 }}
        onClick={() => input.current?.click()}
        onDragOver={(e) => (e.preventDefault(), setOver(true))}
        onDragEnter={(e) => (e.preventDefault(), setOver(true))}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          addFiles(e.dataTransfer.files)
        }}
      >
        <b>Drop images here, or tap to choose or take a photo</b>
        <span>JPG, PNG, WebP or iPhone photos. Several at once is fine.</span>
      </button>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files) addFiles(e.target.files)
          e.target.value = ''
        }}
      />
      <p className="err" role="alert" style={{ marginTop: 8 }}>
        {error}
      </p>
      {done && (
        <p className="ok" role="status">
          {done}
        </p>
      )}

      {staged.map((s, i) => {
        const id = (n: string) => `st-${s.key}-${n}`
        return (
          <div className="staged" key={s.key}>
            <div>
              <div className="thumb">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {s.preview ? <img src={s.preview} alt="" /> : <span>iPhone photo: preview after upload</span>}
              </div>
              <div className="progress" aria-hidden="true">
                <i style={{ width: `${Math.round(s.progress * 100)}%` }} />
              </div>
              <p className="note" style={{ margin: '4px 0 0' }}>
                {s.uploadError ? <span className="err">{s.uploadError}</span> : s.uploadPath ? 'Uploaded' : `Uploading ${Math.round(s.progress * 100)}%`}
              </p>
            </div>
            <fieldset style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
              <legend className="sr-only">Details for image {i + 1}</legend>
              <div className="f2">
                <div>
                  <label htmlFor={id('title')}>Title</label>
                  <input id={id('title')} value={s.fields.title} onChange={(e) => patchFields(s.key, { title: e.target.value })} maxLength={200} />
                </div>
                <div>
                  <label htmlFor={id('kind')}>Type</label>
                  <select id={id('kind')} value={s.fields.kind} onChange={(e) => patchFields(s.key, { kind: e.target.value as PieceFields['kind'] })}>
                    <option value="watercolor">Watercolor</option>
                    <option value="card">Inspiration / greeting card</option>
                  </select>
                </div>
                <div>
                  <label htmlFor={id('price')}>Price ($)</label>
                  <input id={id('price')} inputMode="decimal" placeholder="85" value={s.fields.price} onChange={(e) => patchFields(s.key, { price: e.target.value })} />
                </div>
                <div>
                  <label htmlFor={id('subject')}>Subject</label>
                  <input id={id('subject')} placeholder="Florals, Skies…" value={s.fields.subject} onChange={(e) => patchFields(s.key, { subject: e.target.value })} />
                </div>
                <div>
                  <label htmlFor={id('size')}>Size</label>
                  <input id={id('size')} placeholder="8 x 10 in" value={s.fields.size} onChange={(e) => patchFields(s.key, { size: e.target.value })} />
                </div>
                <div>
                  <label htmlFor={id('year')}>Year</label>
                  <input id={id('year')} value={s.fields.year} onChange={(e) => patchFields(s.key, { year: e.target.value })} />
                </div>
                <div>
                  <label htmlFor={id('status')}>Status</label>
                  <select id={id('status')} value={s.fields.status} onChange={(e) => patchFields(s.key, { status: e.target.value as PieceFields['status'] })}>
                    {PIECE_STATUSES.filter((x) => x.value !== 'reserved').map((x) => (
                      <option key={x.value} value={x.value}>
                        {x.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <label htmlFor={id('desc')}>Short description</label>
              <input id={id('desc')} value={s.fields.description} onChange={(e) => patchFields(s.key, { description: e.target.value })} />
              <label htmlFor={id('alt')}>Alt text (required to publish: describe the image for people who cannot see it)</label>
              <input id={id('alt')} placeholder="Loose watercolor of pink peonies in a blue jug" value={s.fields.alt_text} onChange={(e) => patchFields(s.key, { alt_text: e.target.value })} />
              <label className="check">
                <input type="checkbox" checked={s.fields.featured} onChange={(e) => patchFields(s.key, { featured: e.target.checked })} /> Feature on the home page
              </label>
              <button
                type="button"
                className="btn alt sm"
                onClick={() => {
                  if (s.preview) URL.revokeObjectURL(s.preview)
                  setStaged((l) => l.filter((x) => x.key !== s.key))
                }}
              >
                Remove
              </button>
            </fieldset>
          </div>
        )
      })}
      {staged.length > 0 && (
        <div className="form-actions">
          <button type="button" className="btn go" disabled={busy} onClick={() => commit(true)}>
            {busy ? 'Saving…' : 'Publish all'}
          </button>
          <button type="button" className="btn" disabled={busy} onClick={() => commit(false)}>
            Save as drafts
          </button>
          <button type="button" className="btn alt" disabled={busy} onClick={() => setStaged([])}>
            Clear
          </button>
        </div>
      )}
    </section>
  )
}
