import { requireAdminPage } from '@/lib/auth'
import { getSiteSettings } from '@/lib/settings'
import { CheckSetting, TextSetting } from '@/components/studio/Fields'
import PriceTable from '@/components/studio/PriceTable'

export const dynamic = 'force-dynamic'

export default async function CommissionsSettingsPage() {
  await requireAdminPage()
  const s = await getSiteSettings()
  return (
    <>
      <section className="card pcard">
        <h2>Commission settings</h2>
        <CheckSetting path="comm.open" label="Accepting commission requests" value={s.comm.open} />
        <p className="note" style={{ marginTop: 0 }}>
          When closed, the request form is hidden and the home page says commissions are closed.
        </p>
        <div className="two">
          <TextSetting path="comm.deposit" label="Deposit (%)" type="number" value={s.comm.deposit} />
          <TextSetting path="comm.lead" label="Typical turnaround" value={s.comm.lead} />
        </div>
        <TextSetting path="comm.intro" label="Introduction shown on the page" value={s.comm.intro} multiline />
        <TextSetting path="comm.terms" label="Terms shown on the page (blank line between paragraphs)" value={s.comm.terms} multiline tall />
      </section>
      <section className="card pcard">
        <h2>Starting prices</h2>
        <PriceTable sizes={s.comm.sizes} />
      </section>
    </>
  )
}
