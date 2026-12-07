'use client'
import { useEffect } from 'react'

/** Pauses the background animation while the tab is hidden. */
export default function MotionControl() {
  useEffect(() => {
    const onChange = () => document.documentElement.classList.toggle('paused', document.hidden)
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])
  return null
}
