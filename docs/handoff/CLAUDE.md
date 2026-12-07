# Neely's Artistic Creations: build instructions

You are building the production website for **Neely's Artistic Creations**, a gallery of hand-painted watercolors with a private member zone where Neely uploads watercolors and inspiration/greeting cards, takes payments by Zelle, and handles commission requests.

A working single-file **prototype** is in `prototype/index.html`. Open it in a browser first. It shows the intended pages, flows, copy and look. It is a test build: its data lives only in the browser, its sign-in is fake, and its forms send nothing. Your job is to rebuild it as a real site.

Read in this order:

1. `docs/SPEC.md` for pages, features, data model, acceptance criteria
2. `docs/DESIGN.md` for the visual system and the animated background
3. `docs/PROTOTYPE_NOTES.md` for what is fake in the prototype and what replaces it
4. `docs/OPEN_QUESTIONS.md` for decisions to confirm with the owner before launch
5. `docs/BRIEF.md` for the original brief
6. `design/tokens.css`, `content/site-defaults.json`, `db/schema.sql` as starting files

## Recommended stack (change it if you have a better reason, and say why)

- **Next.js (App Router, TypeScript)** hosted on **Vercel**
- **Supabase** for Postgres, Auth (one admin user), and Storage (images)
- **Plain CSS with the tokens in `design/tokens.css`** (Tailwind is fine if you map the tokens)
- **Resend** (or similar) for transactional email: contact forms, commission requests, order notifications
- **sharp** (server side) to resize uploads and convert HEIC/PNG to WebP and JPEG

Why: one person manages the site, the traffic is small, and she needs to upload from her phone. A managed backend means no server to run.

## Non-negotiables

- **Mobile first.** Most visitors and all of Neely's uploads come from a phone.
- **Neely can run it alone.** Every piece of text and every image must be editable from the member zone. No code changes for routine updates.
- **Paintings are the star.** Color-accurate images, generous space, no UI that competes with the art.
- **Zelle is manual.** Zelle has no merchant checkout or webhook. The site shows pay-to instructions and a memo code, the buyer confirms "I sent it", and Neely marks the order Paid after checking her bank. Never claim a payment is verified automatically.
- **No real money or real emails during development.** The Zelle contact in the defaults is a placeholder ending in `example.com`; keep the warning banner logic that shows when it is still a placeholder.
- **Accessibility:** WCAG 2.2 AA, alt text required on every piece, visible focus, respects `prefers-reduced-motion`.
- **Security:** real authentication for the member zone (no shared password in code), server-side validation of every form, rate limiting and a honeypot field on public forms, uploads limited by type and size, signed or private storage for originals and commission reference images, no secrets in the client bundle.

## Suggested build order

1. Scaffold, tokens, layout shell, animated background, nav, footer
2. Database schema, storage buckets, auth, row-level security (`db/schema.sql`)
3. Public pages reading from the database: Home, Gallery, Cards, About
4. Member zone: sign-in, Work tab (upload, edit, reorder, feature, publish/draft)
5. Zelle checkout flow and Orders tab
6. Contact page, commission form, Inquiries tab and email notifications
7. Content, Commissions and Settings tabs (everything in the prototype that is editable)
8. SEO, social previews, sitemap, performance and accessibility pass
9. Seed with the sample content, write a short owner guide, deploy

## Definition of done

Every acceptance criterion in `docs/SPEC.md` passes, Lighthouse mobile scores are 90+ for performance, accessibility and SEO on Home and Gallery, and Neely can sign in on a phone, upload a painting with a photo, and see it live in under two minutes.

## Working agreements

- Ask the owner (the person who gave you this folder) before changing the design direction or adding features not in the spec.
- Keep the prototype's wording where it is not marked as placeholder. Anything marked "Placeholder" is dummy text for the owner to replace.
- Commit in small steps with clear messages. Keep a `README.md` with setup, environment variables and deploy steps.
