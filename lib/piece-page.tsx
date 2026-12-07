import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect, redirect } from 'next/navigation'
import PieceView from '@/components/PieceView'
import { getPublishedBySlug, getPublishedPieces } from './pieces'
import { getPublicFlags, getSiteSettings } from './settings'
import { formatPrice, pieceHref, statusLabel } from './format'
import { imageUrl } from './image-urls'
import { publicEnv } from './env'
import type { PieceKind } from './types'

/** Shared by /gallery/[slug] and /cards/[slug]. */
export async function pieceStaticParams(kind: PieceKind) {
  try {
    return (await getPublishedPieces()).filter((p) => p.kind === kind).map((p) => ({ slug: p.slug }))
  } catch {
    return []
  }
}

export async function pieceMetadata(kind: PieceKind, slug: string): Promise<Metadata> {
  const p = await getPublishedBySlug(slug)
  if (!p || p.kind !== kind) return { title: 'Not found' }
  const price = formatPrice(p.price_cents)
  const desc = [p.description, [p.subject, p.size, p.year].filter(Boolean).join(', '), price && p.status === 'available' ? `${price}, available` : statusLabel(p.status)]
    .filter(Boolean)
    .join('. ')
  const img = imageUrl(p.image_path, 1600, 'jpg')
  return {
    title: p.title,
    description: desc,
    alternates: { canonical: pieceHref(p) },
    openGraph: {
      title: p.title,
      description: desc,
      type: 'article',
      images: [{ url: img, width: p.image_width || undefined, height: p.image_height || undefined, alt: p.alt_text }],
    },
    twitter: { card: 'summary_large_image', title: p.title, description: desc, images: [img] },
  }
}

export async function PiecePage({ kind, slug }: { kind: PieceKind; slug: string }) {
  const [s, p, flags] = await Promise.all([getSiteSettings(), getPublishedBySlug(slug), getPublicFlags()])
  if (!p) notFound()
  if (p.kind !== kind) permanentRedirect(pieceHref(p))
  if (p.kind === 'card' && !s.show.cards) redirect('/')

  const back = kind === 'card' ? { href: '/cards', label: 'All cards' } : { href: '/gallery', label: 'Watercolor gallery' }
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'VisualArtwork',
    name: p.title,
    description: p.description || undefined,
    image: imageUrl(p.image_path, 1600, 'jpg'),
    artform: kind === 'card' ? 'Card' : 'Painting',
    artMedium: 'Watercolor',
    dateCreated: p.year || undefined,
    creator: { '@type': 'Person', name: 'Neely' },
    url: publicEnv.siteUrl() + pieceHref(p),
    ...(p.price_cents && p.status === 'available'
      ? { offers: { '@type': 'Offer', price: (p.price_cents / 100).toFixed(2), priceCurrency: 'USD', availability: 'https://schema.org/InStock' } }
      : {}),
  }

  return (
    <>
      <Link className="back" href={back.href}>
        ← {back.label}
      </Link>
      <div style={{ marginTop: 8 }}>
        <PieceView piece={p} zelleOn={flags.zelleOn} priority />
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
    </>
  )
}
