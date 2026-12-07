'use client'
import { useRef, useState } from 'react'

export interface TabDef {
  id: string
  label: React.ReactNode
  panel: React.ReactNode
}

/** WAI-ARIA tabs: arrow keys move between tabs, Home/End jump to the ends. */
export default function Tabs({ tabs, initial, label }: { tabs: TabDef[]; initial: string; label: string }) {
  const [current, setCurrent] = useState(tabs.some((t) => t.id === initial) ? initial : tabs[0].id)
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})

  function onKey(e: React.KeyboardEvent, idx: number) {
    let next = -1
    if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length
    else if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = tabs.length - 1
    if (next < 0) return
    e.preventDefault()
    setCurrent(tabs[next].id)
    refs.current[tabs[next].id]?.focus()
  }

  return (
    <div>
      <div className="tabs" role="tablist" aria-label={label}>
        {tabs.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[t.id] = el
            }}
            id={`tab-${t.id}`}
            role="tab"
            type="button"
            className="tab"
            aria-selected={current === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={current === t.id ? 0 : -1}
            onClick={() => setCurrent(t.id)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.id} id={`panel-${t.id}`} role="tabpanel" aria-labelledby={`tab-${t.id}`} hidden={current !== t.id} className="pane">
          {t.panel}
        </div>
      ))}
    </div>
  )
}
