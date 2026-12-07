'use client'
import { useState } from 'react'

/**
 * Local editable state that resets when the server sends a new value (after router.refresh()).
 * Uses React's "adjust state while rendering" pattern instead of an effect.
 */
export function useSynced<T>(value: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [state, setState] = useState(value)
  const [prev, setPrev] = useState(value)
  if (prev !== value) {
    setPrev(value)
    setState(value)
  }
  return [state, setState]
}
