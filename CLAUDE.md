# Neely's Artistic Creations

Gallery site with a private studio. Next.js 16 App Router + Supabase. Read `README.md` first; the original handoff (spec, design, prototype, acceptance criteria) is in `docs/handoff/`.

@AGENTS.md

## Rules

- Mobile first; WCAG 2.2 AA; touch targets ≥ 44px; honor `prefers-reduced-motion`.
- Zelle is manual: never claim a payment is verified. Keep the placeholder warnings (`isPlaceholderContact`).
- Every studio mutation goes through `app/studio/actions.ts` and calls `requireAdmin()`; call `updateTag('pieces' | 'settings')` after changes so cached public pages refresh.
- Public writes go through `app/api/*`: zod validation, honeypot (`company` field), `rateLimit()`.
- Service-role client (`lib/supabase/admin.ts`) only after validation or an admin check. Never expose it client-side.
- Schema changes: add a new file in `supabase/migrations/`, never edit an applied one.
- No real money or email in development: `EMAIL_DELIVERY=log` by default.

## Commands

`npm run dev` · `npm run typecheck` · `npm run lint` · `npm test` · `npm run build` · `npm run db:start` · `npm run seed` · `npm run e2e` (needs a running site and `E2E_ADMIN_PASSWORD`)
