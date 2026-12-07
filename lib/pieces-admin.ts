import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { slugify } from './format'
import { processUpload } from './images'
import { newVersion, uploadProcessed } from './storage'

/** A slug based on the title that no other piece uses. */
export async function uniqueSlug(db: SupabaseClient, title: string, excludeId?: string): Promise<string> {
  const base = slugify(title)
  const { data } = await db.from('pieces').select('id, slug').like('slug', `${base}%`)
  const taken = new Set((data ?? []).filter((r) => r.id !== excludeId).map((r) => r.slug as string))
  if (!taken.has(base)) return base
  for (let i = 2; i < 1000; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`
  return `${base}-${newVersion()}`
}

/** Process an image and store its display sizes under pieces/<pieceId>/<version>. */
export async function storePieceImage(pieceId: string, input: Buffer) {
  const img = await processUpload(input)
  const folder = `pieces/${pieceId}/${newVersion()}`
  await uploadProcessed(folder, img)
  return { image_path: folder, image_width: img.width, image_height: img.height }
}
