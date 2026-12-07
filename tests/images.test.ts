import { describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { processUpload, sniffImageType, UnreadableImageError } from '@/lib/images'

describe('processUpload', () => {
  it('makes WebP and JPEG sizes, applies EXIF rotation and strips metadata', async () => {
    const src = await sharp({ create: { width: 2000, height: 1000, channels: 3, background: '#e89ab5' } })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer()
    const out = await processUpload(src)
    expect(out.files.map((f) => f.name)).toEqual(['480.webp', '480.jpg', '960.webp', '960.jpg', '1600.webp', '1600.jpg'])
    expect(out.width).toBe(1000) // rotated 90°, so the 2000x1000 photo is portrait
    expect(out.height).toBe(2000)
    const meta = await sharp(out.files[1].data).metadata()
    expect(meta.exif).toBeUndefined()
    expect(meta.icc).toBeDefined()
  })
  it('rejects files that are not images', async () => {
    expect(sniffImageType(Buffer.from('<svg></svg>'))).toBeNull()
    await expect(processUpload(Buffer.from('not an image at all'))).rejects.toBeInstanceOf(UnreadableImageError)
  })
})
