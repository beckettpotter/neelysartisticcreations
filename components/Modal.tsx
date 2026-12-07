'use client'
import { useEffect, useRef } from 'react'

/**
 * Native <dialog> as a modal: the browser makes the page behind it inert, traps focus, closes on
 * Escape and returns focus to the control that opened it.
 */
export default function Modal({
  open,
  onClose,
  label,
  narrow,
  children,
}: {
  open: boolean
  onClose: () => void
  label: string
  narrow?: boolean
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const opener = useRef<Element | null>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      opener.current = document.activeElement
      d.showModal()
    } else if (!open && d.open) {
      d.close()
    }
  }, [open])

  return (
    <dialog
      ref={ref}
      className={'modal' + (narrow ? ' narrow' : '')}
      aria-label={label}
      onClose={() => {
        if (opener.current instanceof HTMLElement) opener.current.focus()
        onClose()
      }}
      onClick={(e) => {
        // Click on the backdrop closes the dialog.
        if (e.target === ref.current) ref.current?.close()
      }}
    >
      {open && (
        <div className="modal-body">
          <button type="button" className="btn alt sm modal-close" onClick={() => ref.current?.close()}>
            Close
          </button>
          {children}
        </div>
      )}
    </dialog>
  )
}
