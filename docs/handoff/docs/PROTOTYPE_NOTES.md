# What the prototype fakes, and what replaces it

`prototype/index.html` is a single file with vanilla JS. Use it as a behavioral and visual reference, not as code to port line for line.

| Prototype behavior | Why it is fake | Production replacement |
| --- | --- | --- |
| Password `neely` unlocks the member zone | A shared password in client code | Supabase Auth, one admin user, server-checked sessions, optional MFA |
| Data saved in `localStorage` | One browser only, no sharing | Postgres tables (`db/schema.sql`) |
| Images stored as data URLs, resized in the browser | Storage limits, no originals | Upload to Supabase Storage, process with `sharp`, keep originals private, serve optimized WebP/JPEG sizes |
| iPhone HEIC upload fails | Browsers cannot decode HEIC | Convert HEIC server side |
| Contact and commission forms store to localStorage, send no email | No backend | API routes: validate, honeypot, rate limit, save, email Neely |
| "I have sent the payment" creates a local order | No backend | API route creates the order, reserves the piece in one transaction, sends emails |
| Sample paintings are generated SVG blurs (`paint()`, `seed()`) | Placeholders | Neely's real images. Keep a seed script for development |
| Zelle contact `neely-zelle@example.com` | Placeholder | Neely's real Zelle email or phone, set in Settings; keep the warning while it is a placeholder |
| Backup/restore by copy and paste JSON | Downloads are blocked in the preview sandbox | Real export (JSON plus images) and optional import |
| Hash routes (`#gallery`, `#member`) | Single-page preview constraint | Real routes (see SPEC) |
| Accent color and toggles stored locally | Local only | Stored in `site_settings` and applied server-side to avoid a flash of the wrong color |
| Watercolor flowers drawn by JS functions | Quick to iterate | Keep, or swap for real art assets |

## Behaviors to copy exactly

- Status side effects: new order sets the piece to Reserved; Paid, Shipped set Sold; Cancelled returns Reserved to Available; Awaiting payment sets Reserved.
- Zelle dialog contents and the memo format `Neely - <title> (<code>)` with order code format `N-XXXX`. In production make codes unique in the database.
- Two-step confirmation on every delete and on "reset".
- Hiding Cards or Commissions hides nav links, the home hero button and strip, and redirects routes.
- Commission page lists steps with deposit percentage and turnaround filled from settings.
- Only `http(s)` social links render.
- Gallery filter chips are built from the subjects of published work.
- Public pages never show drafts. Cards disappear from the home featured pool when the Cards page is hidden.

## Behaviors to improve

- Real routing, per-piece URLs, SEO and social previews.
- Optimistic saves with error handling and a visible failure state.
- Focus management in dialogs.
- Reorder by drag and drop in addition to the up/down buttons.
- Email notifications and a delivery log.
