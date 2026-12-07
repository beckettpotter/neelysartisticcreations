import 'server-only'
import { unstable_cache } from 'next/cache'
import { publicClient } from './supabase/public'
import type { PieceKind, PublicPiece } from './types'

export const PUBLIC_PIECE_COLUMNS =
  'id, slug, kind, title, description, subject, size, year, price_cents, status, alt_text, image_path, image_width, image_height, featured'

/** All published pieces in display order. Drafts are excluded by row-level security and by the filter. */
export const getPublishedPieces = unstable_cache(
  async (): Promise<PublicPiece[]> => {
    const { data, error } = await publicClient()
      .from('pieces')
      .select(PUBLIC_PIECE_COLUMNS)
      .eq('published', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false })
    if (error) throw new Error('Could not load pieces: ' + error.message)
    return (data ?? []) as PublicPiece[]
  },
  ['published-pieces'],
  { tags: ['pieces'], revalidate: 3600 },
)

export async function getPublishedByKind(kind: PieceKind): Promise<PublicPiece[]> {
  return (await getPublishedPieces()).filter((p) => p.kind === kind)
}

export async function getPublishedBySlug(slug: string): Promise<PublicPiece | null> {
  return (await getPublishedPieces()).find((p) => p.slug === slug) ?? null
}

/** Subjects of published work, in first-seen order, for the filter chips. */
export function subjectsOf(pieces: PublicPiece[]): string[] {
  const out: string[] = []
  for (const p of pieces) if (p.subject && !out.includes(p.subject)) out.push(p.subject)
  return out
}
