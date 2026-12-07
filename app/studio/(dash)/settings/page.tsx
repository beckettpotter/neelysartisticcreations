import { requireAdminPage } from "@/lib/auth";
import { emailMode, notifyAddress } from "@/lib/email";
import { publicEnv } from "@/lib/env";
import { adminClient } from "@/lib/supabase/admin";
import { formatDate } from "@/lib/format";
import { getPrivateSettings, getSiteSettings } from "@/lib/settings";
import { CheckSetting, TextSetting } from "@/components/studio/Fields";
import {
  AccentPicker,
  EmailSettingsForm,
  TestEmail,
  ZelleForm,
} from "@/components/studio/SettingsParts";
import { Members, Subscribers } from "@/components/studio/AccessParts";
import Mfa from "@/components/studio/Mfa";
import PasswordForm from "@/components/studio/PasswordForm";
import SignOut from "@/components/studio/SignOut";
import type { EmailLogEntry, Member, Subscriber } from "@/lib/types";

export const dynamic = "force-dynamic";

async function listMembers(): Promise<Member[]> {
  const db = adminClient();
  const { data: rows } = await db
    .from("admins")
    .select("user_id, created_at")
    .order("created_at");
  const members = await Promise.all(
    (rows ?? []).map(async (r) => {
      const { data } = await db.auth.admin.getUserById(r.user_id);
      return {
        user_id: r.user_id,
        created_at: r.created_at,
        email: data.user?.email ?? "(unknown)",
        last_sign_in_at: data.user?.last_sign_in_at ?? null,
      };
    }),
  );
  return members;
}

export default async function SettingsPage() {
  const { supabase, email, userId } = await requireAdminPage();
  const [s, priv, log, subs, members, notify] = await Promise.all([
    getSiteSettings(),
    getPrivateSettings(),
    supabase
      .from("email_log")
      .select("id, created_at, kind, to_address, subject, status, error")
      .order("created_at", { ascending: false })
      .limit(25),
    supabase
      .from("subscribers")
      .select("id, email, created_at")
      .order("created_at", { ascending: false }),
    listMembers(),
    notifyAddress(),
  ]);
  const entries = (log.data ?? []) as EmailLogEntry[];
  return (
    <>
      <section className="card pcard">
        <h2>Payments: Zelle</h2>
        <ZelleForm initial={priv.zelle} />
        <p className="note">
          Each piece is sold online only when it is Available and has a price.
          Leave the price empty, or set Not for sale, to show &ldquo;Ask about
          this piece&rdquo; instead.
        </p>
      </section>

      <section className="card pcard">
        <h2>Shipping and pickup</h2>
        <TextSetting
          path="shipping.text"
          label="What buyers read at checkout"
          value={s.shipping.text}
          multiline
          hint="Explain who ships, where to, what it costs, or that pickup is available. Shown above the shipping note in the checkout window."
        />
      </section>

      <section className="card pcard">
        <h2>Website address</h2>
        <TextSetting
          path="siteUrl"
          label="Your domain"
          type="url"
          placeholder={publicEnv.siteUrl()}
          value={s.siteUrl}
          hint="Once your own domain is connected to the site (done in Vercel), enter it here, like https://www.neelyart.com. It is used in emails, search engines and link previews. Leave empty to use the current address."
        />
      </section>

      <section className="card pcard">
        <h2>Appearance</h2>
        <AccentPicker value={s.theme.accent} />
        <CheckSetting
          path="theme.anim"
          label="Animated watercolor background"
          value={s.theme.anim}
        />
        <CheckSetting
          path="theme.botanical"
          label="Watercolor flowers on the background"
          value={s.theme.botanical}
        />
        <p className="note">
          Visitors who ask their device for reduced motion never see the
          animation.
        </p>
      </section>

      <section className="card pcard">
        <h2>Pages and announcement</h2>
        <CheckSetting
          path="show.cards"
          label="Show the Cards page"
          value={s.show.cards}
        />
        <CheckSetting
          path="show.commissions"
          label="Show the Commissions page"
          value={s.show.commissions}
        />
        <CheckSetting
          path="banner.on"
          label="Show an announcement bar at the top"
          value={s.banner.on}
        />
        <TextSetting
          path="banner.text"
          label="Announcement text"
          placeholder="Example: Holiday cards are in stock."
          value={s.banner.text}
        />
      </section>

      <section className="card pcard">
        <h2>Backup</h2>
        <p className="note">
          Download all your content, pieces, orders and inquiries as one file,
          with links to every image. Keep it somewhere safe. Originals stay
          stored privately at full size.
        </p>
        <a className="btn" href="/studio/export" download>
          Download backup
        </a>
      </section>

      <section className="card pcard">
        <h2>Email</h2>
        <p className="note">
          Notifications go to <b>{notify || "(not set)"}</b>.{" "}
          {emailMode() === "log"
            ? "Delivery is off in this build: emails are recorded below instead of sent."
            : "Emails are being delivered."}
        </p>
        <EmailSettingsForm
          initial={priv.email}
          envFallback={process.env.NOTIFY_EMAIL || ""}
        />
        <p className="note">
          Emails are sent from the address set up with the email service (
          {process.env.EMAIL_FROM || "not set yet"}). Changing that sender needs
          your developer, because the domain has to be verified first.
        </p>
        <TestEmail />
        <details style={{ marginTop: 16 }}>
          <summary>Recent emails ({entries.length})</summary>
          {entries.length === 0 ? (
            <p className="note">None yet.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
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
                      <td className={e.status === "failed" ? "err" : undefined}>
                        {e.status === "sent"
                          ? "Sent"
                          : e.status === "logged"
                            ? "Recorded (not sent)"
                            : `Failed: ${e.error ?? ""}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </details>
      </section>

      <section className="card pcard">
        <h2>Email list</h2>
        <CheckSetting
          path="newsletter.on"
          label="Show an email signup at the bottom of every page"
          value={s.newsletter.on}
        />
        <TextSetting
          path="newsletter.title"
          label="Heading"
          value={s.newsletter.title}
        />
        <TextSetting
          path="newsletter.text"
          label="Text"
          value={s.newsletter.text}
          multiline
        />
        <p className="note">
          The site only collects addresses. Write to your list from your own
          email or paste the spreadsheet into an email service.
        </p>
        <Subscribers list={(subs.data ?? []) as Subscriber[]} />
      </section>

      <section className="card pcard">
        <h2>Visitor statistics</h2>
        <TextSetting
          path="analytics.plausible"
          label="Plausible site domain"
          placeholder="neelyart.com"
          value={s.analytics.plausible}
          hint="Optional. After creating a free-trial or paid account at plausible.io for your domain, enter that domain here to start counting visits. Plausible uses no cookies, so no cookie banner is needed. Leave empty to turn statistics off."
        />
      </section>

      <section className="card pcard">
        <h2>Studio members</h2>
        <Members members={members} me={userId} />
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
  );
}
