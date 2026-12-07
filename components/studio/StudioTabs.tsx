'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

export default function StudioTabs({ newInquiries, awaitingOrders }: { newInquiries: number; awaitingOrders: number }) {
  const path = usePathname()
  const tabs = [
    { href: '/studio/work', label: 'Work', n: 0 },
    { href: '/studio/orders', label: 'Orders', n: awaitingOrders, what: 'awaiting payment' },
    { href: '/studio/inquiries', label: 'Inquiries', n: newInquiries, what: 'new' },
    { href: '/studio/content', label: 'Content', n: 0 },
    { href: '/studio/commissions', label: 'Commissions', n: 0 },
    { href: '/studio/settings', label: 'Settings', n: 0 },
  ]
  return (
    <nav className="tabs" aria-label="Studio sections">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} className="tab" aria-current={path === t.href ? 'page' : undefined}>
          {t.label}
          {t.n > 0 && (
            <span className="badge">
              {t.n}
              <span className="sr-only"> {t.what}</span>
            </span>
          )}
        </Link>
      ))}
    </nav>
  )
}
