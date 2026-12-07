import type { MetadataRoute } from 'next'
import { getPublishedPieces } from '@/lib/pieces'
import { getSiteSettings, getSiteUrl } from '@/lib/settings'
import { pieceHref } from '@/lib/format'
import { imageUrl } from '@/lib/image-urls'

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (await getSiteUrl())
  const [s, pieces] = await Promise.all([getSiteSettings(), getPublishedPieces()])
  const pages = ['/', '/gallery', ...(s.show.cards ? ['/cards'] : []), ...(s.show.commissions ? ['/commissions'] : []), '/about', '/contact']
  return [
    ...pages.map((p) => ({ url: base + p, changeFrequency: 'weekly' as const, priority: p === '/' ? 1 : 0.7 })),
    ...pieces
      .filter((p) => s.show.cards || p.kind !== 'card')
      .map((p) => ({ url: base + pieceHref(p), changeFrequency: 'monthly' as const, priority: 0.6, images: [imageUrl(p.image_path, 1600, 'jpg')] })),
  ]
}
