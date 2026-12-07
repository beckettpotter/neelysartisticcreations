# Neely's Artistic Creations

Production website for Neely's hand-painted watercolors and cards: a public gallery with Zelle checkout, contact and commission forms, and a private studio (member zone) where Neely runs everything from her phone.

Built from the handoff in [`docs/handoff/`](docs/handoff/) (spec, design, prototype). Neely's own how-to is in [`docs/OWNER_GUIDE.md`](docs/OWNER_GUIDE.md).

## Stack

| Piece | Choice | Why |
| --- | --- | --- |
| App | Next.js 16 (App Router, TypeScript) on Vercel | As recommended in the handoff |
| Data, auth, images | Supabase: Postgres, Auth, Storage | One managed backend, no server to run |
| Styling | Plain CSS with the handoff tokens (`app/globals.css`) | No build-time CSS framework needed |
| Images | `sharp` server-side; `heic-convert` for iPhone HEIC | Prebuilt sharp cannot decode HEVC |
| Email | Resend HTTP API (no SDK) | Off by default; every email is logged |
| Validation | `zod` on every form and studio action | |

There are no changes to the recommended stack. Two additions:

- **Direct-to-storage uploads.** Phone photos are often 5 to 12 MB, but Vercel limits request bodies to 4.5 MB, so the browser uploads straight to private Supabase Storage with a one-time signed URL. The server then reads the file, converts and resizes it, and stores the display sizes. Commission reference photos work the same way.
- **`private_settings` table.** The Zelle contact is kept out of the public `site_settings` row and is only sent by the checkout API, as suggested in the handoff schema notes.

## How it works

```
Browser ──► Next.js pages (cached, revalidated on every studio change)
        ──► /api/* public routes: validate (zod) → honeypot → rate limit (Postgres) → save → email
        ──► Studio server actions: verify session + admins table (+ MFA if enrolled) → RLS-scoped queries
        ──► Supabase Storage (signed upload URLs)
              public-images  optimized WebP + JPEG at 480/960/1600 px (public)
              originals      full-size uploads (private, admin only)
              references     commission reference photos (private, signed URLs)
```

- **Zelle is manual.** "I have sent the payment" creates an order and reserves the piece in one database transaction (`create_order`). Nothing claims the payment is verified: Neely checks her bank and marks the order Paid. Status side effects live in `set_order_status`: Paid or Shipped sets the piece Sold, Awaiting payment sets Reserved, Cancelled returns a Reserved piece to Available.
- **Order codes** (`N-XXXX`) are reserved in `order_codes` when the checkout dialog opens, so they are unique before the buyer pastes the memo `Neely - <title> (<code>)`.
- **Placeholders can't pass for real.** While the Zelle contact or the public contact email is still a placeholder (empty, `example.com`, or a `(555)` number), a "Test build" bar shows on every page, the checkout dialog warns not to send money, and the studio lists what is left to replace.
- **Images.** Each upload is auto-rotated from EXIF, converted to sRGB with the profile embedded (paintings look the same in every browser), stripped of other metadata including GPS, and saved in three sizes as WebP with JPEG fallback. Originals are kept privately.

## Local development

Needs Node 20.9+, Docker (for the local Supabase stack).

```bash
npm install
npm run db:start                 # local Supabase: Postgres, Auth, Storage, Mailpit (applies migrations)
npx supabase status -o env       # copy ANON_KEY and SERVICE_ROLE_KEY
cp .env.example .env.local       # fill in the two keys
npm run seed                     # sample paintings and cards from the prototype
ADMIN_PASSWORD='choose-a-long-one' npm run create-admin -- you@example.com
npm run dev                      # http://localhost:3000, studio at /studio
```

Password-reset emails from Supabase Auth land in Mailpit at http://127.0.0.1:54324. Site emails (orders, messages) are not sent locally; they appear in **Studio › Settings › Recent emails** and in the dev server log.

Public pages are cached. Studio changes refresh them instantly. The seed script refreshes them too by calling `POST /api/revalidate` (authorized with the service-role key). After any other change outside the studio (SQL, dashboard edits), call that endpoint, restart, or wait up to an hour.

### Checks

```bash
npm run typecheck && npm run lint && npm test      # types, lint, unit tests (vitest)
npm run build
E2E_ADMIN_PASSWORD='…' npm run e2e                 # with `npm run dev` or `npm start` running
```

`npm run e2e` drives a phone-sized Chromium through every acceptance criterion in `docs/handoff/docs/SPEC.md` §6 (26 checks) against the local stack. It needs Playwright with Chromium available (`NODE_PATH=$(npm root -g)` if installed globally), refuses to run against non-local URLs, and changes data, so run `npm run seed -- --force` afterwards. Set `E2E_HEIC_FILE` to a `.heic` photo to test the iPhone path.

Last run (local production build): all 26 checks pass. Lighthouse mobile on Home and Gallery: 100 for performance, accessibility and SEO.

## Environment variables

| Variable | Where | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | all | Public address, no trailing slash. Used in emails, sitemap, social previews. |
| `NEXT_PUBLIC_SUPABASE_URL` | all | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | all | Anon / publishable key (safe in the browser; RLS protects data) |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | Service role / secret key. Never prefix with `NEXT_PUBLIC_`. |
| `EMAIL_DELIVERY` | server | `log` (default: record only) or `resend` (send for real) |
| `RESEND_API_KEY` | server | Needed for `resend` |
| `EMAIL_FROM` | server | Verified sender, e.g. `Neely's Artistic Creations <studio@herdomain.com>` |
| `NOTIFY_EMAIL` | server | Where order, message and commission notifications go |
| `RATE_LIMIT_SALT` | server | Random string; visitor IPs are stored only as salted hashes |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | all | Optional. Enables Plausible analytics (no cookies, no banner needed) |

Email only goes out when `EMAIL_DELIVERY=resend` **and** a key and sender are set, so development never sends real email.

## Deploy (Supabase + Vercel)

1. **Supabase:** create a project. Then link and push the schema:
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref>
   npm run db:push            # applies supabase/migrations (tables, RLS, functions, buckets)
   ```
2. **Supabase Auth settings** (Dashboard › Authentication):
   - Turn **off** "Allow new users to sign up" (the studio has one admin, created by script).
   - Site URL: your public URL. Redirect URLs: add `https://<your-domain>/auth/callback`.
   - Minimum password length 10. Enable **TOTP** under Multi-Factor if Neely wants two-step sign-in.
   - Set up custom SMTP (Resend works) so password-reset emails come from her domain.
3. **Vercel:** import the repository, set the environment variables above (Production), deploy.
4. **Admin and content** (run locally against production by putting the production values in `.env.local` temporarily, then removing them):
   ```bash
   npm run create-admin -- neely@herdomain.com     # prints a one-time password
   npm run seed                                     # optional sample content; skip for a real launch
   ```
   With `NEXT_PUBLIC_SITE_URL` set to the deployed address, the seed script also refreshes the live site's cached pages.
5. **Domain:** add it in Vercel, update `NEXT_PUBLIC_SITE_URL` and the Supabase Site URL, redeploy.
6. **Email:** verify the sending domain in Resend, then set `EMAIL_DELIVERY=resend`, `RESEND_API_KEY`, `EMAIL_FROM`, `NOTIFY_EMAIL`. Use Studio › Settings › Send a test email.
7. **Backups:** Supabase Pro includes daily database backups. For a full copy including images, run `npm run backup` (writes `backups/<timestamp>/`). Neely can also download a JSON backup from Studio › Settings.

## Defaults taken for the open questions

These follow `docs/handoff/docs/OPEN_QUESTIONS.md`. **Confirm each with the owner before launch.**

| # | Question | Built with |
| --- | --- | --- |
| 1 | Domain | Vercel temporary URL; connect the domain later |
| 2 | Zelle details | Placeholder `neely-zelle@example.com` with warnings until replaced in Settings |
| 3 | Selling model | Both: Buy with Zelle only when a piece is Available and priced; otherwise "Ask about this piece" |
| 4 | Shipping | Buyer leaves a shipping or pickup note; no calculator |
| 5 | Prints / card sets | Not in this version |
| 6 | Brand assets | Typographic logo and the prototype's generated flowers (`public/flowers/*.svg`, regenerate with `npm run flowers`; replace with her scans if she has them) |
| 7 | Copy | Prototype placeholder text, marked "Placeholder", editable in the studio |
| 8 | Commission policy | 50% deposit, 4 to 6 weeks, placeholder terms (all editable) |
| 9 | Email | One notification address (`NOTIFY_EMAIL`); delivery off until configured |
| 10 | Extra access | One admin |
| 11 | Email list | Not in this version |
| 12 | Analytics | Optional Plausible via `NEXT_PUBLIC_PLAUSIBLE_DOMAIN`; no tracking cookies |
| 13 | Launch content | Seeded with the prototype's sample paintings |

## Decisions and deviations worth knowing

- **"Studio login" link colour.** The design asks for the footer link at about 50% opacity, but that fails WCAG AA contrast (a non-negotiable). It uses a lighter grey (`#6e6979`, 5.0:1) instead, so it still reads as faint.
- **Header on phones** scrolls away instead of staying sticky: with six links it wraps to two rows and would cover a third of a phone screen. It is sticky from 761 px up.
- **Accent color** is limited to the four presets on the server, so a stored value can never inject CSS.
- **Piece URLs** (`/gallery/<slug>`) are set when a piece is created and don't change when the title changes, so shared links keep working. A card opened at a `/gallery/` URL redirects to `/cards/`.
- **Backup** is an export (JSON with image links, plus `npm run backup` for a full offline copy). Import is not built; restore is a developer task from the backup files.
- **Abandoned uploads** (photos uploaded in the studio but never published) stay in `originals/incoming/`. They are private; clear them occasionally from the Supabase dashboard.
- **Rate limits** (per visitor, per 10 minutes): 5 messages, 5 commission requests, 6 reference uploads, 20 checkout starts, 5 order confirmations. They fail closed if the database is unreachable.

## Project layout

```
app/                    routes (public pages, /api, /studio, /auth/callback, sitemap, robots)
  studio/actions.ts     every studio mutation (server actions, admin-checked)
components/             public UI; components/studio/ for the member zone
lib/                    data access, auth, images, email, rate limit, validation, formatting
supabase/migrations/    schema, RLS, functions, storage buckets
scripts/                seed, create-admin, backup, flowers, e2e
content/site-defaults.json   default site text and settings (merged under stored values)
docs/handoff/           the original handoff (spec, design, prototype)
```
