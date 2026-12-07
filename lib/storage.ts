import 'server-only'
import { adminClient } from './supabase/admin'
import type { ProcessedImage } from './images'

export const BUCKET_PUBLIC = 'public-images'
export const BUCKET_ORIGINALS = 'originals'
export const BUCKET_REFERENCES = 'references'

/** Upload processed sizes into a new versioned folder. Files are immutable, so cache them for a year. */
export async function uploadProcessed(folder: string, img: ProcessedImage): Promise<void> {
  const storage = adminClient().storage.from(BUCKET_PUBLIC)
  for (const f of img.files) {
    const { error } = await storage.upload(`${folder}/${f.name}`, f.data, {
      contentType: f.contentType,
      cacheControl: '31536000',
      upsert: true,
    })
    if (error) throw new Error(`Image upload failed: ${error.message}`)
  }
}

/** Remove every file in a folder of a bucket (one level deep). */
export async function removeFolder(bucket: string, folder: string | null | undefined): Promise<void> {
  if (!folder) return
  const storage = adminClient().storage.from(bucket)
  const { data } = await storage.list(folder, { limit: 100 })
  if (data?.length) await storage.remove(data.map((f) => `${folder}/${f.name}`))
}

export async function removeObject(bucket: string, path: string | null | undefined): Promise<void> {
  if (!path) return
  await adminClient().storage.from(bucket).remove([path])
}

export async function downloadObject(bucket: string, path: string): Promise<Buffer> {
  const { data, error } = await adminClient().storage.from(bucket).download(path)
  if (error || !data) throw new Error('Could not read the uploaded file' + (error ? `: ${error.message}` : ''))
  return Buffer.from(await data.arrayBuffer())
}

export function newVersion(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}
