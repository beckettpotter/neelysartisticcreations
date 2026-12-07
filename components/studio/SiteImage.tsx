'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createUploadUrl, removeSiteImage, setSiteImage, type SiteImageKind } from '@/app/studio/actions'
import { imageUrl } from '@/lib/image-urls'
import { ACCEPT, guessImageType, uploadToSigned } from '@/lib/upload-client'
import type { StoredImage } from '@/lib/types'
import ConfirmButton from './ConfirmButton'
import { useSave } from './SaveStatus'

/** Upload, replace or remove the About photo or the logo. */
export default function SiteImage({ kind, label, current, hint }: { kind: SiteImageKind; label: string; current: StoredImage | null; hint?: string }) {
  const save = useSave()
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function choose(file: File) {
    setBusy(true)
    setError('')
    try {
      const u = await createUploadUrl({ contentType: guessImageType(file), size: file.size })
      if (!u.ok) throw new Error(u.error)
      await uploadToSigned('originals', u.data!.path, u.data!.token, file)
      const r = await save(setSiteImage(kind, u.data!.path), `${label} updated`)
      if (!r.ok) throw new Error(r.error)
      router.refresh()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <label htmlFor={`${kind}-file`}>{label}</label>
      {hint && <p className="note" style={{ margin: '0 0 6px' }}>{hint}</p>}
      {current && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl(current.path, 480, 'webp')} alt={`Current ${label.toLowerCase()}`} style={{ width: 140, borderRadius: 6, margin: '6px 0' }} />
      )}
      <div className="row">
        <input id={`${kind}-file`} type="file" accept={ACCEPT} disabled={busy} style={{ maxWidth: 320 }} onChange={(e) => e.target.files?.[0] && choose(e.target.files[0])} />
        {current && <ConfirmButton label={`Remove ${label.toLowerCase()}`} confirmLabel="Really remove?" onConfirm={async () => (await save(removeSiteImage(kind), `${label} removed`)).ok && router.refresh()} />}
      </div>
      {busy && <p className="note">Uploading…</p>}
      <p className="err" role="alert">
        {error}
      </p>
    </div>
  )
}
