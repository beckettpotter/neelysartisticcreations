import type { Metadata } from 'next'
import CollectionPage from '@/components/CollectionPage'
import { getPublishedByKind } from '@/lib/pieces'
import { getPublicFlags, getSiteSettings } from '@/lib/settings'

export async function generateMetadata(): Promise<Metadata> {
  const { pages } = await getSiteSettings()
  return { title: pages.galleryTitle, description: pages.galleryLead || undefined, alternates: { canonical: '/gallery' } }
}

export default async function GalleryPage() {
  const [s, pieces, flags] = await Promise.all([getSiteSettings(), getPublishedByKind('watercolor'), getPublicFlags()])
  return <CollectionPage title={s.pages.galleryTitle} lead={s.pages.galleryLead} pieces={pieces} zelleOn={flags.zelleOn} />
}
