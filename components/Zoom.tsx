'use client'
import { useState } from 'react'
import Picture from './Picture'
import { imageUrl } from '@/lib/image-urls'

/** Large image with a keyboard-accessible zoom toggle. Pinch-zoom works natively on phones. */
export default function Zoom({ path, width, height, alt, priority }: { path: string; width: number; height: number; alt: string; priority?: boolean }) {
  const [on, setOn] = useState(false)
  return (
    <div className={'zoom' + (on ? ' on' : '')}>
      <div
        className="zoom-view"
        tabIndex={on ? 0 : -1}
        role={on ? 'region' : undefined}
        aria-label={on ? 'Zoomed image. Use arrow keys to move around.' : undefined}
      >
        {on ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl(path, 1600, 'webp')} width={width} height={height} alt={alt} />
        ) : (
          <Picture path={path} width={width} height={height} alt={alt} sizes="(max-width: 760px) 100vw, 600px" priority={priority} />
        )}
      </div>
      <button type="button" className="btn alt sm zoom-btn" aria-pressed={on} onClick={() => setOn((v) => !v)}>
        {on ? 'Fit to screen' : 'Zoom in'}
      </button>
    </div>
  )
}
