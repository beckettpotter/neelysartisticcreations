import { imageUrl, srcSet } from '@/lib/image-urls'

interface Props {
  path: string
  width: number
  height: number
  alt: string
  sizes: string
  priority?: boolean
  className?: string
}

/** Pre-sized WebP with JPEG fallback. Width and height keep the true proportions and avoid layout shift. */
export default function Picture({ path, width, height, alt, sizes, priority, className }: Props) {
  return (
    <picture>
      <source type="image/webp" srcSet={srcSet(path, 'webp', width)} sizes={sizes} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className={className}
        src={imageUrl(path, 960, 'jpg')}
        srcSet={srcSet(path, 'jpg', width)}
        sizes={sizes}
        width={width || undefined}
        height={height || undefined}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        decoding="async"
      />
    </picture>
  )
}
