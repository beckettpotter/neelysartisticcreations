import 'server-only'
import sharp from 'sharp'
import { IMAGE_WIDTHS } from './image-urls'

export const ACCEPTED_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'] as const
export const MAX_ORIGINAL_BYTES = 30 * 1024 * 1024
export const MAX_REFERENCE_BYTES = 15 * 1024 * 1024

export class UnreadableImageError extends Error {
  constructor(message = 'That file could not be read as an image. Try a JPG, PNG, WebP or iPhone photo.') {
    super(message)
  }
}

const HEIF_BRANDS = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1']

function isHeif(buf: Buffer): boolean {
  if (buf.length < 12 || buf.toString('ascii', 4, 8) !== 'ftyp') return false
  return HEIF_BRANDS.includes(buf.toString('ascii', 8, 12))
}

/** Sniff the real type from the file's bytes rather than trusting the browser. */
export function sniffImageType(buf: Buffer): (typeof ACCEPTED_UPLOAD_TYPES)[number] | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg'
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
  if (isHeif(buf)) return 'image/heic'
  return null
}

/** Decode anything we accept into something sharp can read. iPhone HEIC needs a separate decoder. */
async function decodable(buf: Buffer): Promise<Buffer> {
  if (!isHeif(buf)) return buf
  try {
    await sharp(buf).metadata()
    // sharp can open the container, but prebuilt sharp has no HEVC decoder, so test a real decode.
    await sharp(buf).resize(8).toBuffer()
    return buf
  } catch {
    const { default: convert } = await import('heic-convert')
    const out = await convert({ buffer: buf, format: 'JPEG', quality: 0.95 })
    return Buffer.from(out as ArrayBuffer)
  }
}

export interface ProcessedFile {
  name: string
  contentType: 'image/webp' | 'image/jpeg'
  data: Buffer
}

export interface ProcessedImage {
  width: number
  height: number
  files: ProcessedFile[]
}

/**
 * Turn an upload into display sizes: WebP plus JPEG fallback at each width in IMAGE_WIDTHS.
 * Orientation is applied from EXIF, colors are converted to sRGB with the profile embedded so
 * paintings look the same in every browser, and all other metadata (including GPS) is removed.
 */
export async function processUpload(input: Buffer): Promise<ProcessedImage> {
  if (!sniffImageType(input)) throw new UnreadableImageError()
  let source: Buffer
  try {
    source = await decodable(input)
    // Normalize once: auto-orient, sRGB.
    source = await sharp(source, { failOn: 'error' }).rotate().toColorspace('srgb').png({ compressionLevel: 1 }).toBuffer()
  } catch (e) {
    if (e instanceof UnreadableImageError) throw e
    throw new UnreadableImageError()
  }

  const files: ProcessedFile[] = []
  let width = 0
  let height = 0
  for (const w of IMAGE_WIDTHS) {
    const resized = sharp(source).resize({ width: w, withoutEnlargement: true })
    const webp = await resized.clone().webp({ quality: 84, smartSubsample: true }).withIccProfile('srgb').toBuffer({ resolveWithObject: true })
    const jpg = await resized.clone().flatten({ background: '#ffffff' }).jpeg({ quality: 86, mozjpeg: true }).withIccProfile('srgb').toBuffer()
    files.push({ name: `${w}.webp`, contentType: 'image/webp', data: webp.data })
    files.push({ name: `${w}.jpg`, contentType: 'image/jpeg', data: jpg })
    if (webp.info.width > width) {
      width = webp.info.width
      height = webp.info.height
    }
  }
  return { width, height, files }
}

/** A single viewable JPEG for commission reference photos (metadata, including GPS, removed). */
export async function processReference(input: Buffer): Promise<Buffer> {
  if (!sniffImageType(input)) throw new UnreadableImageError()
  try {
    const src = await decodable(input)
    return await sharp(src, { failOn: 'error' })
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .toColorspace('srgb')
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 85, mozjpeg: true })
      .toBuffer()
  } catch {
    throw new UnreadableImageError()
  }
}
