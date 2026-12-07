'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

export default function Nav({ showCards, showCommissions, cardsLabel }: { showCards: boolean; showCommissions: boolean; cardsLabel: string }) {
  const path = usePathname()
  const links = [
    { href: '/', label: 'Home' },
    { href: '/gallery', label: 'Gallery' },
    ...(showCards ? [{ href: '/cards', label: cardsLabel }] : []),
    ...(showCommissions ? [{ href: '/commissions', label: 'Commissions' }] : []),
    { href: '/about', label: 'About' },
    { href: '/contact', label: 'Contact' },
  ]
  const isCurrent = (href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(href + '/'))
  return (
    <nav className="nav" aria-label="Main">
      {links.map((l) => (
        <Link key={l.href} href={l.href} aria-current={isCurrent(l.href) ? 'page' : undefined}>
          {l.label}
        </Link>
      ))}
    </nav>
  )
}
