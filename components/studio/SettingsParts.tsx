'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { saveSiteSetting, saveZelle, sendTestEmail } from '@/app/studio/actions'
import { ACCENT_PRESETS, isPlaceholderContact } from '@/lib/format'
import type { PrivateSettings } from '@/lib/types'
import { useSave } from './SaveStatus'

export function ZelleForm({ initial }: { initial: PrivateSettings['zelle'] }) {
  const save = useSave()
  const router = useRouter()
  const [z, setZ] = useState(initial)
  const [saved, setSaved] = useState(initial)
  async function commit(next: PrivateSettings['zelle']) {
    setZ(next)
    if (JSON.stringify(next) === JSON.stringify(saved)) return
    const r = await save(saveZelle(next))
    if (r.ok) {
      setSaved(next)
      router.refresh()
    }
  }
  return (
    <>
      <label className="check">
        <input type="checkbox" checked={z.on} onChange={(e) => commit({ ...z, on: e.target.checked })} /> Show &ldquo;Buy with Zelle&rdquo; on available pieces that have a price
      </label>
      <label htmlFor="pz-name">Name buyers will see</label>
      <input id="pz-name" value={z.name} onChange={(e) => setZ({ ...z, name: e.target.value })} onBlur={() => commit(z)} />
      <label htmlFor="pz-contact">Zelle email or mobile number</label>
      <input id="pz-contact" value={z.contact} onChange={(e) => setZ({ ...z, contact: e.target.value })} onBlur={() => commit({ ...z, contact: z.contact.trim() })} aria-describedby="pz-note" />
      <p className="note" id="pz-note">
        Use the email or phone registered with Zelle at your bank. Buyers only see it in the checkout window.
        {isPlaceholderContact(saved.contact) && <b> This is still a placeholder, so buyers see a &ldquo;do not send real money&rdquo; warning.</b>}
      </p>
    </>
  )
}

export function AccentPicker({ value }: { value: string }) {
  const save = useSave()
  const router = useRouter()
  const [v, setV] = useState(value)
  return (
    <div role="group" aria-labelledby="accent-l">
      <p id="accent-l" style={{ fontWeight: 500, fontSize: '0.88rem', margin: '10px 0 6px' }}>
        Accent color
      </p>
      {ACCENT_PRESETS.map((p) => (
        <button
          key={p.value}
          type="button"
          className="sw"
          style={{ background: p.value }}
          aria-label={p.label}
          title={p.label}
          aria-pressed={v === p.value}
          onClick={async () => {
            const before = v
            setV(p.value)
            const r = await save(saveSiteSetting('theme.accent', p.value))
            if (!r.ok) setV(before)
            else router.refresh()
          }}
        />
      ))}
    </div>
  )
}

export function TestEmail() {
  const save = useSave()
  const router = useRouter()
  const [msg, setMsg] = useState('')
  return (
    <p>
      <button
        type="button"
        className="btn alt sm"
        onClick={async () => {
          const r = await save(sendTestEmail(), 'Test email processed')
          if (r.ok) setMsg(r.data!.delivered ? `Test email processed for ${r.data!.to}. See the result below.` : 'The test email failed. See the reason below.')
          router.refresh()
        }}
      >
        Send a test email
      </button>{' '}
      <span className="note" role="status">
        {msg}
      </span>
    </p>
  )
}
