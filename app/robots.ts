import type { MetadataRoute } from 'next'
import { getSiteUrl } from '@/lib/settings'

export default async function robots(): Promise<MetadataRoute.Robots> {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/studio', '/api/', '/auth/'] }],
    sitemap: `${(await getSiteUrl())}/sitemap.xml`,
  }
}
