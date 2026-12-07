'use client'

/** Content type for an image file. iPhone HEIC files often arrive with an empty type. */
export function guessImageType(f: File): string {
  if (f.type && f.type !== 'application/octet-stream') return f.type
  const ext = f.name.split('.').pop()?.toLowerCase()
  return ext === 'heic' ? 'image/heic' : ext === 'heif' ? 'image/heif' : ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg'
}

export const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif'

/**
 * Upload a file straight to Supabase Storage with a one-time signed upload token, reporting
 * progress. The raw bytes are sent with an explicit content type so HEIC passes the bucket's
 * type check.
 */
export function uploadToSigned(bucket: string, path: string, token: string, file: File, onProgress?: (fraction: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/upload/sign/${bucket}/${path}?token=${encodeURIComponent(token)}`
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', url)
    xhr.setRequestHeader('content-type', guessImageType(file))
    xhr.setRequestHeader('x-upsert', 'false')
    xhr.setRequestHeader('apikey', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total)
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve()
      else {
        let msg = 'Upload failed.'
        try {
          const b = JSON.parse(xhr.responseText)
          if (/size/i.test(b.message || b.error || '')) msg = 'That file is too large.'
          else if (/mime|type/i.test(b.message || b.error || '')) msg = 'That file type is not accepted. Use JPG, PNG, WebP or HEIC.'
        } catch {}
        reject(new Error(msg))
      }
    }
    xhr.onerror = () => reject(new Error('Upload failed. Check your connection and try again.'))
    xhr.send(file)
  })
}
