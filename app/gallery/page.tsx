import type { Metadata } from 'next'
import CollectionPage from '@/components/CollectionPage'
import { getPublishedByKind } from '@/lib/pieces'
import { getPublicFlags } from '@/lib/settings'

export const metadata: Metadata = {
  title: 'Watercolor gallery',
  description: 'Original hand-painted watercolors: landscapes, florals and skies. See availability and prices.',
  alternates: { canonical: '/gallery' },
}

export default async function GalleryPage() {
  const [pieces, flags] = await Promise.all([getPublishedByKind('watercolor'), getPublicFlags()])
  return (
    <CollectionPage
      title="Watercolor gallery"
      lead="Select a painting to view it larger and see availability."
      pieces={pieces}
      zelleOn={flags.zelleOn}
    />
  )
}
