import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { ContactPage } from '@/lib/contact-page'
import { getSiteSettings } from '@/lib/settings'

export const metadata: Metadata = {
  title: 'Commissions',
  description: 'Custom watercolors from your idea: a place that matters, a bouquet, a pet, or a one-of-a-kind gift.',
  alternates: { canonical: '/commissions' },
}

export default async function Page() {
  const s = await getSiteSettings()
  if (!s.show.commissions) redirect('/')
  return <ContactPage tab="commission" />
}
