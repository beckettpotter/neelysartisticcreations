import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import CollectionPage from '@/components/CollectionPage'
import { getPublishedByKind } from '@/lib/pieces'
import { getPublicFlags, getSiteSettings } from '@/lib/settings'

export const metadata: Metadata = {
  title: 'Inspiration & greeting cards',
  description: 'Small original watercolors, printed or painted on card stock.',
  alternates: { canonical: '/cards' },
}

export default async function CardsPage() {
  const s = await getSiteSettings()
  if (!s.show.cards) redirect('/')
  const [pieces, flags] = await Promise.all([getPublishedByKind('card'), getPublicFlags()])
  return (
    <CollectionPage
      title="Inspiration & greeting cards"
      lead="Small original watercolors, printed or painted on card stock. Select a card to purchase or ask about it."
      pieces={pieces}
      zelleOn={flags.zelleOn}
    />
  )
}
