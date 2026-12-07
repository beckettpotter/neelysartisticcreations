import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import CollectionPage from '@/components/CollectionPage'
import { getPublishedByKind } from '@/lib/pieces'
import { getPublicFlags, getSiteSettings } from '@/lib/settings'

export async function generateMetadata(): Promise<Metadata> {
  const { pages } = await getSiteSettings()
  return { title: pages.cardsTitle, description: pages.cardsLead || undefined, alternates: { canonical: '/cards' } }
}

export default async function CardsPage() {
  const s = await getSiteSettings()
  if (!s.show.cards) redirect('/')
  const [pieces, flags] = await Promise.all([getPublishedByKind('card'), getPublicFlags()])
  return <CollectionPage title={s.pages.cardsTitle} lead={s.pages.cardsLead} pieces={pieces} zelleOn={flags.zelleOn} />
}
