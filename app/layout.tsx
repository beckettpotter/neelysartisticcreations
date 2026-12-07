import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import Script from 'next/script'
import { DM_Sans, Fraunces } from 'next/font/google'
import './globals.css'
import Background from '@/components/Background'
import Divider from '@/components/Divider'
import MotionControl from '@/components/MotionControl'
import Nav from '@/components/Nav'
import Newsletter from '@/components/Newsletter'
import { getSiteSettings, getSiteUrl } from '@/lib/settings'
import { ACCENT_PRESETS, isAccessibleAccent, isHostname } from '@/lib/format'
import { imageUrl } from '@/lib/image-urls'

const fraunces = Fraunces({ subsets: ['latin'], weight: ['300', '400', '500'], variable: '--font-display', display: 'swap' })
const dmSans = DM_Sans({ subsets: ['latin'], weight: ['400', '500', '700'], variable: '--font-body', display: 'swap' })

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSiteSettings()
  return {
    metadataBase: new URL(await getSiteUrl()),
    title: { default: s.name, template: `%s | ${s.name}` },
    description: `${s.tagline}. ${s.heroText}`,
    openGraph: { siteName: s.name, type: 'website', locale: 'en_US' },
    twitter: { card: 'summary_large_image' },
  }
}

export const viewport: Viewport = { themeColor: '#fbf9f5', width: 'device-width', initialScale: 1 }

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await getSiteSettings()
  // Only a validated #rrggbb with AA contrast is used, so a bad stored value can never inject CSS.
  const accent = isAccessibleAccent(s.theme.accent) ? s.theme.accent : ACCENT_PRESETS[0].value
  const htmlClass = [fraunces.variable, dmSans.variable, s.theme.anim ? '' : 'noanim', s.theme.botanical ? '' : 'nobotan']
    .filter(Boolean)
    .join(' ')
  const plausibleSetting = s.analytics.plausible || process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN || ''
  const plausible = isHostname(plausibleSetting) ? plausibleSetting : ''

  return (
    <html lang="en" className={htmlClass} style={{ ['--accent' as string]: accent }}>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Background flowers={s.theme.botanical} />
        <MotionControl />
        {s.banner.on && s.banner.text.trim() && <div className="announce">{s.banner.text}</div>}
        <header className="site-header">
          <div className="bar">
            <Link className={s.logoImg ? 'logo logo-img' : 'logo'} href="/">
              {s.logoImg ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={imageUrl(s.logoImg.path, 480, 'webp')} alt={s.name} width={s.logoImg.width} height={s.logoImg.height} />
              ) : (
                s.name
              )}
            </Link>
            <Nav showCards={s.show.cards} showCommissions={s.show.commissions} cardsLabel={s.pages.cardsNav} />
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <footer className="site-footer">
          <Divider center />
          <div>
            {s.name}. {s.footer}
          </div>
          {s.newsletter.on && <Newsletter title={s.newsletter.title} text={s.newsletter.text} />}
          <Link className="studio-link" href="/studio" rel="nofollow">
            Studio login
          </Link>
        </footer>
        {plausible && <Script defer data-domain={plausible} src="https://plausible.io/js/script.js" strategy="afterInteractive" />}
      </body>
    </html>
  )
}
