'use client'
import { useEffect, useState } from 'react'

/** Two-step confirmation: the first press arms the button, the second performs the action. */
export default function ConfirmButton({ label, confirmLabel, onConfirm, className = 'btn danger sm', ariaLabel }: { label: string; confirmLabel: string; onConfirm: () => void; className?: string; ariaLabel?: string }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 5000)
    return () => clearTimeout(t)
  }, [armed])
  return (
    <button
      type="button"
      className={className}
      aria-label={armed ? undefined : ariaLabel}
      onClick={() => {
        if (!armed) return setArmed(true)
        setArmed(false)
        onConfirm()
      }}
      onBlur={() => setArmed(false)}
    >
      {armed ? confirmLabel : label}
    </button>
  )
}
