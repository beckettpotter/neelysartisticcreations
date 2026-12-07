import 'server-only'
import { unstable_cache } from 'next/cache'
import { publicClient } from './supabase/public'
import { adminClient } from './supabase/admin'
import { mergeSettings, PRIVATE_DEFAULTS, SITE_DEFAULTS } from './settings-defaults'
import type { PrivateSettings, SiteSettings } from './types'
import { publicEnv } from './env'

// The cache holds only the stored row; defaults are merged on every read, so a value cached by an
// older deployment (before a setting existed) still gets the new setting's default.
const getStoredSiteSettings = unstable_cache(
  async (): Promise<unknown> => {
    const { data, error } = await publicClient().from('site_settings').select('data').eq('id', 1).maybeSingle()
    if (error) throw new Error('Could not load site settings: ' + error.message)
    return data?.data ?? {}
  },
  ['site-settings-raw'],
  { tags: ['settings'], revalidate: 3600 },
)

export async function getSiteSettings(): Promise<SiteSettings> {
  return mergeSettings(SITE_DEFAULTS, await getStoredSiteSettings())
}

/** Private settings (Zelle). Never cached, never sent to public pages. */
export async function getPrivateSettings(): Promise<PrivateSettings> {
  const { data, error } = await adminClient().from('private_settings').select('data').eq('id', 1).maybeSingle()
  if (error) throw new Error('Could not load private settings: ' + error.message)
  return mergeSettings(PRIVATE_DEFAULTS, data?.data)
}

/**
 * Small public flags derived from private settings: whether Zelle checkout is on and whether any
 * development placeholder is still in place (drives the placeholder warnings). Never includes
 * the Zelle contact itself.
 */
export const getPublicFlags = unstable_cache(
  async () => {
    const [site, priv] = await Promise.all([getSiteSettings(), getPrivateSettings()])
    const { isPlaceholderContact } = await import('./format')
    const zellePlaceholder = isPlaceholderContact(priv.zelle.contact)
    const contactPlaceholder = isPlaceholderContact(site.contact.email)
    return {
      zelleOn: priv.zelle.on && priv.zelle.contact.trim() !== '',
      zellePlaceholder,
      contactPlaceholder,
      anyPlaceholder: (priv.zelle.on && zellePlaceholder) || contactPlaceholder,
    }
  },
  ['public-flags-v2'],
  { tags: ['settings'], revalidate: 3600 },
)

/** The public address: the studio setting once a domain is connected, otherwise NEXT_PUBLIC_SITE_URL. */
export async function getSiteUrl(): Promise<string> {
  const s = await getSiteSettings()
  return (s.siteUrl || publicEnv.siteUrl()).replace(/\/+$/, '')
}
