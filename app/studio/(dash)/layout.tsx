import type { Metadata } from 'next'
import Link from 'next/link'
import { requireAdminPage } from '@/lib/auth'
import { emailMode, notifyAddress } from '@/lib/email'
import { isPlaceholderContact } from '@/lib/format'
import { getPrivateSettings, getSiteSettings } from '@/lib/settings'
import SignOut from '@/components/studio/SignOut'
import StudioTabs from '@/components/studio/StudioTabs'
import { SaveStatusProvider } from '@/components/studio/SaveStatus'
import './studio.css'

export const metadata: Metadata = { title: 'Studio', robots: { index: false, follow: false } }

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const { supabase } = await requireAdminPage()
  const [inq, ord, site, priv] = await Promise.all([
    supabase.from('inquiries').select('id', { count: 'exact', head: true }).eq('status', 'New'),
    supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'awaiting_payment'),
    getSiteSettings(),
    getPrivateSettings(),
  ])

  const warnings: React.ReactNode[] = []
  if (priv.zelle.on && isPlaceholderContact(priv.zelle.contact))
    warnings.push(
      <>
        The Zelle contact is still a placeholder, so buyers see a &ldquo;do not send real money&rdquo; warning. <Link href="/studio/settings">Set it in Settings</Link>.
      </>,
    )
  if (isPlaceholderContact(site.contact.email))
    warnings.push(
      <>
        The public contact email is a placeholder. <Link href="/studio/content">Update it in Content</Link>.
      </>,
    )
  if (!(await notifyAddress()) || isPlaceholderContact((await notifyAddress())) || emailMode() === 'log')
    warnings.push(<>Email notifications are not being delivered yet (they are recorded in Settings &gt; Recent emails). Your developer sets this up.</>)

  return (
    <SaveStatusProvider>
      <div className="row between">
        <h1 style={{ fontSize: 'clamp(1.6rem, 3.6vw, 2.1rem)' }}>Studio</h1>
        <SignOut />
      </div>
      {warnings.length > 0 && (
        <ul className="warn studio-warnings">
          {warnings.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      )}
      <StudioTabs newInquiries={inq.count ?? 0} awaitingOrders={ord.count ?? 0} />
      {children}
    </SaveStatusProvider>
  )
}
