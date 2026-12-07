'use client'
import { createContext, useCallback, useContext, useRef, useState } from 'react'
import type { Result } from '@/app/studio/actions'

type Status = { kind: 'idle' } | { kind: 'saving' } | { kind: 'saved'; text: string } | { kind: 'error'; text: string }

const Ctx = createContext<{ run: <T>(p: Promise<Result<T>>, okText?: string) => Promise<Result<T>> } | null>(null)

/** Every change autosaves; this shows "Saving…", "Saved" or the reason it failed. */
export function SaveStatusProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pending = useRef(0)

  const run = useCallback(async <T,>(p: Promise<Result<T>>, okText = 'Saved'): Promise<Result<T>> => {
    clearTimeout(timer.current)
    pending.current++
    setStatus({ kind: 'saving' })
    let r: Result<T>
    try {
      r = await p
    } catch {
      r = { ok: false, error: 'Could not reach the server. Check your connection and try again.' }
    }
    pending.current--
    if (!r.ok) setStatus({ kind: 'error', text: `Not saved: ${r.error}` })
    else if (pending.current === 0) {
      setStatus({ kind: 'saved', text: okText })
      timer.current = setTimeout(() => setStatus({ kind: 'idle' }), 2500)
    }
    return r
  }, [])

  return (
    <Ctx.Provider value={{ run }}>
      <div className="savebar" role="status" aria-live="polite">
        {status.kind === 'saving' && <span className="note">Saving…</span>}
        {status.kind === 'saved' && <span className="ok">✓ {status.text}</span>}
        {status.kind === 'error' && <span className="err">{status.text}</span>}
      </div>
      {children}
    </Ctx.Provider>
  )
}

export function useSave() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useSave must be used inside SaveStatusProvider')
  return c.run
}
