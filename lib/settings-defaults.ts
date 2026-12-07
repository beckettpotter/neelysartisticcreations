import defaults from '../content/site-defaults.json'
import type { PrivateSettings, SiteSettings } from './types'

const { zelle, email, _note, aboutImg, logoImg, ...rest } = defaults as typeof defaults & { _note?: string }
void _note
void aboutImg
void logoImg

export const SITE_DEFAULTS: SiteSettings = { ...rest, aboutImg: null, logoImg: null }
export const PRIVATE_DEFAULTS: PrivateSettings = { zelle, email }

type Json = Record<string, unknown>
const isObj = (v: unknown): v is Json => !!v && typeof v === 'object' && !Array.isArray(v)

/** Deep-merge stored values over defaults. Arrays and scalars replace; unknown keys are dropped. */
export function mergeSettings<T>(base: T, stored: unknown): T {
  if (!isObj(stored) || !isObj(base)) return structuredClone(base)
  const out: Json = structuredClone(base) as Json
  for (const key of Object.keys(out)) {
    if (!(key in stored)) continue
    const b = out[key]
    const s = stored[key]
    if (isObj(b)) out[key] = mergeSettings(b, s)
    else if (b === null || typeof s === typeof b || (Array.isArray(b) && Array.isArray(s))) out[key] = s
  }
  return out as T
}
