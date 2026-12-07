import type { Metadata } from 'next'
import Divider from '@/components/Divider'
import Picture from '@/components/Picture'
import { getSiteSettings } from '@/lib/settings'
import { paragraphs } from '@/lib/format'

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSiteSettings()
  return { title: s.aboutTitle, alternates: { canonical: '/about' } }
}

export default async function AboutPage() {
  const s = await getSiteSettings()
  const img = s.aboutImg
  return (
    <>
      <h1 style={{ fontSize: 'clamp(1.6rem, 3.6vw, 2.1rem)' }}>{s.aboutTitle}</h1>
      <Divider />
      <div className={'about' + (img ? ' with-photo' : '')} style={{ marginTop: 16 }}>
        <div>
          {paragraphs(s.aboutBody).map((lines, i) => (
            <p key={i}>
              {lines.map((l, j) => (
                <span key={j}>
                  {j > 0 && <br />}
                  {l}
                </span>
              ))}
            </p>
          ))}
        </div>
        {img && (
          <Picture path={img.path} width={img.width} height={img.height} alt="Portrait of the artist" sizes="(max-width: 760px) 100vw, 280px" />
        )}
      </div>
    </>
  )
}
