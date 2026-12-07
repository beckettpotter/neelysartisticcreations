/** Public image URLs for processed uploads. Safe for client components. */
export const IMAGE_WIDTHS = [480, 960, 1600] as const
export type ImageWidth = (typeof IMAGE_WIDTHS)[number]

const base = () => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/public-images`

export function imageUrl(path: string, width: ImageWidth, ext: 'webp' | 'jpg'): string {
  return `${base()}/${path}/${width}.${ext}`
}

/** srcset using the real pixel width of each file (small originals are never enlarged). */
export function srcSet(path: string, ext: 'webp' | 'jpg', naturalWidth: number): string {
  const seen = new Set<number>()
  const parts: string[] = []
  for (const w of IMAGE_WIDTHS) {
    const real = naturalWidth > 0 ? Math.min(w, naturalWidth) : w
    if (seen.has(real)) continue
    seen.add(real)
    parts.push(`${imageUrl(path, w, ext)} ${real}w`)
  }
  return parts.join(', ')
}
