import type { Metadata } from 'next'
import { ContactPage } from '@/lib/contact-page'

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Ask about a painting or card, a purchase, or a custom watercolor commission.',
  alternates: { canonical: '/contact' },
}

export default async function Page({ searchParams }: { searchParams: Promise<{ piece?: string; tab?: string }> }) {
  const sp = await searchParams
  return <ContactPage tab={sp.tab === 'commission' ? 'commission' : 'message'} pieceSlug={typeof sp.piece === 'string' ? sp.piece : undefined} />
}
