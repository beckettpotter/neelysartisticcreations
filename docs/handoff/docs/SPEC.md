# Product spec

## 1. Purpose

A professional online gallery of Neely's hand-painted watercolors and her inspiration/greeting cards, with:

- a public site where visitors browse, buy by Zelle, ask questions and request commissions
- a private member zone where Neely manages everything herself

## 2. Audience

- **Art lovers and collectors** want large, color-true images, details and availability.
- **Gift-givers and card buyers** want to find cards quickly and buy or ask.
- **Friends, family and followers** arrive from social media on a phone.

## 3. Public pages

| Route | Page | Notes |
| --- | --- | --- |
| `/` | Home | Headline and intro (editable), hero image from featured work, commissions strip (open/closed state), recent work grid |
| `/gallery` | Watercolor gallery | Masonry grid, filter chips by subject, opens a detail view |
| `/cards` | Inspiration and greeting cards | Same pattern as the gallery. Can be hidden from Settings |
| `/commissions` | Commissions | Opens the Contact page on the Commissions tab. Can be hidden from Settings |
| `/about` | About | Title, text, optional photo, all editable |
| `/contact` | Contact | Details panel plus two tabs: Send a message, Commissions |
| `/studio` | Member zone | Sign-in then dashboard. **Not in the main nav.** Linked only by a small, faint "Studio login" link in the footer |

Each piece also gets its own shareable URL (`/gallery/[slug]`, `/cards/[slug]`) with title, description, price, status and a social preview image. In the prototype the detail view is a lightbox; keep the lightbox behavior in the browsing grid and make the URL work as a direct page.

### Piece detail

Large image (pinch-zoom on mobile, keyboard accessible), title, description, subject, size, year, price, status badge (Available / Reserved / Sold / Not for sale). Actions:

- **Buy with Zelle** if the piece is Available, has a price greater than zero, and Zelle is enabled
- **Ask a question** (opens Contact with the message prefilled with the piece title)

### Zelle checkout flow

1. Buyer taps Buy with Zelle. A dialog shows: piece and amount, the Zelle name and email/phone, a unique order code, a memo to paste (`Neely - <title> (<code>)`), Copy buttons, and the note that Zelle payments generally cannot be undone.
2. Buyer enters name, email and an optional shipping or pickup note, then taps "I have sent the payment".
3. Server creates an order (`awaiting_payment`) and sets the piece to Reserved. Buyer sees a confirmation with the order code. Email the buyer a receipt of the request and email Neely a notification.
4. Neely checks her bank, then marks the order Paid (piece becomes Sold), Shipped, or Cancelled (piece returns to Available, only if it was Reserved).
5. If the Zelle contact still ends in `example.com` or is empty, show the "test build, do not send real money" warning in the dialog.

Do not build card payments in this version.

### Contact page

- **Details panel (editable):** email, phone, studio location, hours, typical reply time, optional Instagram/Facebook/Pinterest links (only `http(s)` links are shown).
- **Send a message tab:** name, email, topic (Question about a piece, Purchase or shipping, Prints licensing or wholesale, Press or collaboration, Something else), message.
- **Commissions tab:**
  - Open/Closed badge, intro text
  - "How it works": Inquiry, Consultation (written quote), Deposit (percentage, by Zelle), Painting (typical turnaround), Delivery
  - Starting prices table by size
  - Terms text
  - Request form: name, email, phone (optional), project type (Landscape or scene, Floral or botanical, Home or place, Pet portrait, Gift or special occasion, Custom card set, Something else), approximate size (from the price table plus "Custom or not sure"), budget (Under $100, $100 to $250, $250 to $500, $500 or more, Not sure yet), needed-by date (optional), idea description, optional reference image
  - When commissions are Closed, hide the form and show a note pointing to the message tab

All public forms: server-side validation, honeypot, rate limit, email to Neely, and a row in the Inquiries table.

## 4. Member zone (`/studio`)

Single admin user (Neely). Authentication via Supabase Auth with email magic link or email plus password and reset. Add MFA as an option. Everything is behind auth; nothing is indexed.

Tabs, with badge counts for new inquiries and orders awaiting payment:

### Work
- **Upload:** drag and drop or tap to choose or take a photo; multiple files at once. Accept JPG, PNG, WebP, and iPhone HEIC. Server converts and resizes (display sizes plus thumbnails, WebP with JPEG fallback) and keeps the original privately.
- **For each upload:** title, type (Watercolor or Inspiration/greeting card), price, subject, size, year, status, short description, alt text (required to publish). Buttons: Publish all, Save as drafts.
- **All work table:** thumbnail, inline title, type, price, status (Available, Reserved, Sold, Not for sale), Published/Draft, Featured, Edit, Delete (two-step confirm), Move up/down to control display order. Edit dialog covers every field and replacing the image.

### Orders
List with date, code, piece, buyer (name, email, note), amount, status dropdown (Awaiting payment, Paid, Shipped, Cancelled) with the piece-status side effects in section 3.

### Inquiries
Filter chips: All, Messages, Commissions, New. Each item shows all submitted fields, reference image, a status dropdown (messages: New, Replied, Archived; commissions: New, In discussion, Quoted, Deposit received, In progress, Completed, Declined), private notes, a Reply by email link, and a two-step Delete.

### Content
Site name, tagline, footer note; home headline and intro; About title, text (blank line between paragraphs) and photo; contact details and social links.

### Commissions
Open/closed switch, deposit percentage, typical turnaround, intro text, terms text, editable starting-price table (add, edit, remove rows).

### Settings
- Zelle: enable switch, name shown to buyers, Zelle email or mobile number
- Appearance: accent color from four presets (dusty rose `#a65d7a`, sage green `#4f7a5c`, slate blue `#4a6b8f`, plum `#7a5a8c`), animated background on/off, watercolor flowers on/off
- Pages: show/hide Cards and Commissions
- Announcement bar: on/off and text
- Backup/export of content and data (the prototype used copy/paste JSON; a download is fine in production)
- Change password and sign out

Autosave with a visible "Saved" confirmation on every change.

## 5. Data model

See `db/schema.sql`. Tables: `pieces`, `orders`, `inquiries`, `site_settings` (single JSON row), `admins`. Defaults for site settings are in `content/site-defaults.json`.

Money is stored in cents. Statuses are enumerated in the schema checks.

## 6. Acceptance criteria

1. A visitor on a phone can browse Gallery and Cards, filter by subject, open a piece and zoom.
2. Available priced pieces show Buy with Zelle; Reserved, Sold and Not for sale pieces do not.
3. Completing the Zelle flow creates an order, reserves the piece, sends two emails, and shows the order in the member zone.
4. Marking an order Paid sets the piece to Sold; Cancelled returns a Reserved piece to Available.
5. A message and a commission request (with and without a reference image) each create an Inquiry and send an email to Neely.
6. Closing commissions removes the form and updates the home strip.
7. Neely can sign in on a phone, take a photo, fill in title and alt text, publish, and see it on the public gallery within two minutes.
8. Unauthenticated requests cannot read drafts, orders, inquiries, originals or reference images, and cannot call admin endpoints.
9. Hiding Cards or Commissions removes the nav links and redirects the routes.
10. Every editable item in section 4 persists across reloads and devices.
11. Public pages work with JavaScript animations off and with `prefers-reduced-motion`.
12. No placeholder email or Zelle value can be mistaken for real: the placeholder warning appears until replaced.
