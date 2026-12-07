'use client'
import { useSynced } from '@/lib/use-synced'
import { useId } from 'react'
import { useRouter } from 'next/navigation'
import { saveSiteSetting } from '@/app/studio/actions'
import { useSave } from './SaveStatus'

/** Text input or textarea bound to one site setting; saves when you leave the field. */
export function TextSetting({ path, label, value, multiline, tall, type = 'text', placeholder, hint }: { path: string; label: string; value: string; multiline?: boolean; tall?: boolean; type?: string; placeholder?: string; hint?: string }) {
  const id = useId()
  const save = useSave()
  const router = useRouter()
  const [v, setV] = useSynced(value)
  const [saved, setSaved] = useSynced(value)
  async function commit() {
    if (v === saved) return
    const r = await save(saveSiteSetting(path, v))
    if (r.ok) {
      setSaved(v)
      router.refresh()
    }
  }
  const props = { id, value: v, placeholder, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV(e.target.value), onBlur: commit, 'aria-describedby': hint ? id + '-h' : undefined }
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      {multiline ? <textarea className={tall ? 'tall' : undefined} {...props} /> : <input type={type} {...props} />}
      {hint && (
        <p className="note" id={id + '-h'} style={{ margin: '4px 0 0' }}>
          {hint}
        </p>
      )}
    </div>
  )
}

export function CheckSetting({ path, label, value }: { path: string; label: string; value: boolean }) {
  const save = useSave()
  const router = useRouter()
  const [v, setV] = useSynced(value)
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={v}
        onChange={async (e) => {
          const next = e.target.checked
          setV(next)
          const r = await save(saveSiteSetting(path, next))
          if (!r.ok) setV(!next)
          else router.refresh()
        }}
      />{' '}
      {label}
    </label>
  )
}
