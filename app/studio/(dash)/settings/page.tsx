import { requireAdminPage } from '@/lib/auth'
import { emailMode, notifyAddress } from '@/lib/email'
import { formatDate } from '@/lib/format'
import { getPrivateSettings, getSiteSettings } from '@/lib/settings'
import { CheckSetting, TextSetting } from '@/components/studio/Fields'
import { AccentPicker, TestEmail, ZelleForm } from '@/components/studio/SettingsParts'
import Mfa from '@/components/studio/Mfa'
import PasswordForm from '@/components/studio/PasswordForm'
import SignOut from '@/components/studio/SignOut'
import type { EmailLogEntry } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function SettingsPage() {
  const { supabase, email } = await requireAdminPage()
  const [s, priv, log] = await Promise.all([
    getSiteSettings(),
    getPrivateSettings(),
    supabase.from('email_log').select('id, created_at, kind, to_address, subject, status, error').order('created_at', { ascending: false }).limit(25),
  ])
  const entries = (log.data ?? []) as EmailLogEntry[]
  return (
    <>
      <section className="card pcard">
        <h2>Payments: Zelle</h2>
        <ZelleForm initial={priv.zelle} />
      </section>

      <section className="card pcard">
        <h2>Appearance</h2>
        <AccentPicker value={s.theme.accent} />
        <CheckSetting path="theme.anim" label="Animated watercolor background" value={s.theme.anim} />
        <CheckSetting path="theme.botanical" label="Watercolor flowers on the background" value={s.theme.botanical} />
        <p className="note">Visitors who ask their device for reduced motion never see the animation.</p>
      </section>

      <section className="card pcard">
        <h2>Pages and announcement</h2>
        <CheckSetting path="show.cards" label="Show the Cards page" value={s.show.cards} />
        <CheckSetting path="show.commissions" label="Show the Commissions page" value={s.show.commissions} />
        <CheckSetting path="banner.on" label="Show an announcement bar at the top" value={s.banner.on} />
        <TextSetting path="banner.text" label="Announcement text" placeholder="Example: Holiday cards are in stock." value={s.banner.text} />
      </section>

      <section className="card pcard">
        <h2>Backup</h2>
        <p className="note">
          Download all your content, pieces, orders and inquiries as one file, with links to every image. Keep it somewhere safe. Originals stay stored privately at full size.
        </p>
        <a className="btn" href="/studio/export" download>
          Download backup
        </a>
      </section>

      <section className="card pcard">
        <h2>Email</h2>
        <p className="note">
          Notifications go to <b>{notifyAddress() || '(not set)'}</b>.{' '}
          {emailMode() === 'log' ? 'Delivery is off in this build: emails are recorded below instead of sent.' : 'Emails are being delivered.'}
        </p>
        <TestEmail />
        <h3 style={{ marginTop: 16 }}>Recent emails</h3>
        {entries.length === 0 ? (
          <p className="note">None yet.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="log">
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">To</th>
                  <th scope="col">Subject</th>
                  <th scope="col">Result</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id}>
                    <td>{formatDate(e.created_at)}</td>
                    <td>{e.to_address}</td>
                    <td>{e.subject}</td>
                    <td className={e.status === 'failed' ? 'err' : undefined}>
                      {e.status === 'sent' ? 'Sent' : e.status === 'logged' ? 'Recorded (not sent)' : `Failed: ${e.error ?? ''}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card pcard">
        <h2>Account</h2>
        <p className="note">Signed in as {email}.</p>
        <h3>Change password</h3>
        <PasswordForm />
        <h3 style={{ marginTop: 20 }}>Two-step sign-in (optional)</h3>
        <Mfa />
        <div style={{ marginTop: 20 }}>
          <SignOut />
        </div>
      </section>
    </>
  )
}
