'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { saveEmailSettings, saveSiteSetting, saveZelle, sendTestEmail } from '@/app/studio/actions'
import { ACCENT_PRESETS, contrastRatio, isAccessibleAccent, isPlaceholderContact } from '@/lib/format'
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
  const [custom, setCustom] = useState(ACCENT_PRESETS.some((p) => p.value === value) ? '#8a4f66' : value)
  const customOk = isAccessibleAccent(custom)
  async function choose(next: string) {
    const before = v
    setV(next)
    const r = await save(saveSiteSetting('theme.accent', next))
    if (!r.ok) setV(before)
    else router.refresh()
  }
  return (
    <div role="group" aria-labelledby="accent-l">
      <p id="accent-l" style={{ fontWeight: 500, fontSize: '0.88rem', margin: '10px 0 6px' }}>
        Accent color
      </p>
      {ACCENT_PRESETS.map((p) => (
        <button key={p.value} type="button" className="sw" style={{ background: p.value }} aria-label={p.label} title={p.label} aria-pressed={v === p.value} onClick={() => choose(p.value)} />
      ))}
      <div className="row" style={{ marginTop: 10, alignItems: 'center' }}>
        <label htmlFor="accent-custom" style={{ margin: 0 }}>
          Your own brand color
        </label>
        <input id="accent-custom" type="color" value={custom} onChange={(e) => setCustom(e.target.value)} style={{ width: 56, height: 44, padding: 2 }} aria-describedby="accent-custom-n" />
        <button type="button" className="btn alt sm" disabled={!customOk || v === custom} onClick={() => choose(custom)}>
          {v === custom ? 'In use' : 'Use this color'}
        </button>
      </div>
      <p className="note" id="accent-custom-n" style={{ marginTop: 4 }}>
        {customOk
          ? 'Readable as button text and on the page.'
          : `Too light to read as button text (contrast ${contrastRatio(custom, '#ffffff').toFixed(1)}:1, needs 4.5:1). Pick a darker shade.`}
      </p>
    </div>
  )
}

export function EmailSettingsForm({ initial, envFallback }: { initial: PrivateSettings['email']; envFallback: string }) {
  const save = useSave()
  const router = useRouter()
  const [e, setE] = useState(initial)
  const [saved, setSaved] = useState(initial)
  async function commit(next: PrivateSettings['email']) {
    const clean = { notify: next.notify.trim(), replyTo: next.replyTo.trim() }
    setE(clean)
    if (JSON.stringify(clean) === JSON.stringify(saved)) return
    const r = await save(saveEmailSettings(clean))
    if (r.ok) {
      setSaved(clean)
      router.refresh()
    }
  }
  return (
    <>
      <label htmlFor="em-notify">Send notifications to</label>
      <input id="em-notify" type="email" value={e.notify} placeholder={envFallback} onChange={(x) => setE({ ...e, notify: x.target.value })} onBlur={() => commit(e)} aria-describedby="em-notify-n" />
      <p className="note" id="em-notify-n" style={{ margin: '4px 0 0' }}>
        New orders, messages and commission requests are emailed here.{envFallback ? ` Leave empty to use ${envFallback}.` : ''}
      </p>
      <label htmlFor="em-reply">Buyers&rsquo; replies go to</label>
      <input id="em-reply" type="email" value={e.replyTo} placeholder="Your contact email" onChange={(x) => setE({ ...e, replyTo: x.target.value })} onBlur={() => commit(e)} aria-describedby="em-reply-n" />
      <p className="note" id="em-reply-n" style={{ margin: '4px 0 0' }}>
        When a buyer answers their order email, it goes to this address. Leave empty to use the contact email from the Content tab.
      </p>
    </>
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
