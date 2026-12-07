import { requireAdminPage } from '@/lib/auth'
import { getSiteSettings } from '@/lib/settings'
import { TextSetting } from '@/components/studio/Fields'
import SiteImage from '@/components/studio/SiteImage'

export const dynamic = 'force-dynamic'

export default async function ContentPage() {
  await requireAdminPage()
  const s = await getSiteSettings()
  return (
    <>
      <p className="note">Every change saves when you leave the field and appears on the site right away.</p>
      <section className="card pcard">
        <h2>Branding</h2>
        <TextSetting path="name" label="Site name" value={s.name} />
        <TextSetting path="tagline" label="Tagline" value={s.tagline} />
        <TextSetting path="footer" label="Footer note" value={s.footer} />
        <SiteImage kind="logo" label="Logo" current={s.logoImg} hint="Optional. Replaces the site name at the top of every page. A wide image with a transparent or white background works best." />
      </section>
      <section className="card pcard">
        <h2>Home page</h2>
        <TextSetting path="heroTitle" label="Headline" value={s.heroTitle} />
        <TextSetting path="heroText" label="Intro text" value={s.heroText} multiline />
      </section>
      <section className="card pcard">
        <h2>About page</h2>
        <TextSetting path="aboutTitle" label="Page title" value={s.aboutTitle} />
        <TextSetting path="aboutBody" label="Text (leave a blank line between paragraphs)" value={s.aboutBody} multiline tall />
        <SiteImage kind="about" label="Photo" current={s.aboutImg} />
      </section>
      <section className="card pcard">
        <h2>Gallery and Cards pages</h2>
        <TextSetting path="pages.galleryTitle" label="Gallery page title" value={s.pages.galleryTitle} />
        <TextSetting path="pages.galleryLead" label="Gallery page intro" value={s.pages.galleryLead} multiline />
        <TextSetting path="pages.cardsNav" label="Cards menu label" value={s.pages.cardsNav} hint='For example "Cards & Prints" if you also sell prints or card sets there.' />
        <TextSetting path="pages.cardsTitle" label="Cards page title" value={s.pages.cardsTitle} />
        <TextSetting path="pages.cardsLead" label="Cards page intro" value={s.pages.cardsLead} multiline />
      </section>
      <section className="card pcard">
        <h2>Contact details</h2>
        <div className="two">
          <TextSetting path="contact.email" label="Email" type="email" value={s.contact.email} />
          <TextSetting path="contact.phone" label="Phone" type="tel" value={s.contact.phone} />
        </div>
        <TextSetting path="contact.location" label="Location" value={s.contact.location} />
        <div className="two">
          <TextSetting path="contact.hours" label="Hours" value={s.contact.hours} />
          <TextSetting path="contact.response" label="Typical reply time" value={s.contact.response} hint='Shown as "Usually within …"' />
        </div>
        <div className="two">
          <TextSetting path="contact.instagram" label="Instagram link" type="url" placeholder="https://" value={s.contact.instagram} />
          <TextSetting path="contact.facebook" label="Facebook link" type="url" placeholder="https://" value={s.contact.facebook} />
        </div>
        <TextSetting path="contact.pinterest" label="Pinterest link" type="url" placeholder="https://" value={s.contact.pinterest} />
      </section>
    </>
  )
}
