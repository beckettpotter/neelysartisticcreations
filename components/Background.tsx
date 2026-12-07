import { FLOWERS } from '@/lib/flowers'

/** Fixed, non-interactive background: drifting washes, paper grain and watercolor flowers. */
export default function Background({ flowers }: { flowers: boolean }) {
  return (
    <>
      <div className="washes" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="grain" aria-hidden="true" />
      {flowers && (
        <div className="botan" aria-hidden="true">
          {FLOWERS.map((f) => {
            const pos = Object.fromEntries(
              Object.entries(f.style).map(([k, v]) => [k, typeof v === 'number' ? `${v}px` : v]),
            )
            return (
              <div key={f.file} className="fl-wrap" style={{ ...pos, rotate: `${f.rotate}deg` }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/flowers/${f.file}.svg`} alt="" width={f.width} height={f.width * 1.5} decoding="async" />
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}
