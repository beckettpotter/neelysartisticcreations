/**
 * End-to-end check of the acceptance criteria in docs/handoff/docs/SPEC.md section 6, against a
 * running site (npm run dev or npm start) and the local Supabase stack.
 *
 *   E2E_ADMIN_EMAIL=... E2E_ADMIN_PASSWORD=... npm run e2e
 *
 * Needs Playwright with Chromium installed (not a project dependency). It changes data: run it
 * against local development only, then `npm run seed -- --force` to reset.
 */
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import sharp from 'sharp'
import { SITE_DEFAULTS } from '../lib/settings-defaults'
import type { Browser, BrowserContext, Page } from 'playwright'

const require = createRequire(import.meta.url)
const { chromium, devices } = require('playwright') as typeof import('playwright')

const BASE = process.env.E2E_BASE_URL || 'http://localhost:3000'
const EMAIL = process.env.E2E_ADMIN_EMAIL || 'neely@example.com'
const PASSWORD = process.env.E2E_ADMIN_PASSWORD || ''
const HEIC = process.env.E2E_HEIC_FILE || ''
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
if (!/127\.0\.0\.1|localhost/.test(url) || !/localhost|127\.0\.0\.1/.test(BASE)) throw new Error('Refusing to run e2e against a non-local site.')
const service = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
const anon = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } })

let failures = 0
let currentPage: Page | null = null
async function check(name: string, fn: () => Promise<void>) {
  try {
    await fn()
    console.log(`  ✓ ${name}`)
  } catch (e) {
    failures++
    if (process.env.E2E_SHOTS && currentPage) await currentPage.screenshot({ path: `${process.env.E2E_SHOTS}/fail-${failures}.png` }).catch(() => {})
    console.log(`  ✗ ${name}\n      ${(e as Error).message.split('\n').join('\n      ')}`)
  }
}
function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg)
}
const piece = async (slug: string) => (await service.from('pieces').select('*').eq('slug', slug).single()).data
const emailsSince = async (t: string) => (await service.from('email_log').select('kind, to_address, status').gte('created_at', t)).data ?? []
const now = () => new Date().toISOString()

async function signIn(page: Page) {
  await page.goto(BASE + '/studio')
  await page.waitForURL(/\/studio\/login/)
  await page.getByLabel('Email').fill(EMAIL)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/\/studio\/work/)
}
async function waitSaved(page: Page) {
  await page.locator('.savebar .ok').first().waitFor({ timeout: 20000 })
  await page.locator('.savebar .ok').first().waitFor({ state: 'detached', timeout: 10000 }).catch(() => {})
}
async function rowIndex(page: Page, title: string) {
  const titles = await page.locator('.witem input[id$="-t"]').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value))
  const i = titles.indexOf(title)
  if (i < 0) throw new Error('row not found: ' + title)
  return i
}
async function main() {
  assert(PASSWORD, 'Set E2E_ADMIN_PASSWORD')
  await service.from('rate_limits').delete().neq('key', '')
  // Start from a clean slate (local only): earlier runs leave orders and inquiries behind.
  await service.from('orders').delete().not('id', 'is', null)
  await service.from('inquiries').delete().not('id', 'is', null)
  await service.from('pieces').delete().eq('title', 'Garden Gate')
  await service.from('subscribers').delete().not('id', 'is', null)
  {
    const { data } = await service.auth.admin.listUsers({ perPage: 200 })
    for (const u of data?.users ?? []) if (u.email === 'helper@example.com') await service.auth.admin.deleteUser(u.id)
  }
  const refreshed = await fetch(BASE + '/api/revalidate', { method: 'POST', headers: { authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}` } })
  assert(refreshed.ok, `could not refresh cached pages (HTTP ${refreshed.status})`)
  const browser: Browser = await chromium.launch()
  const phone: BrowserContext = await browser.newContext({ ...devices['iPhone 13'] })
  const p = await phone.newPage()
  currentPage = p
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))

  console.log('1. Browse, filter, open, zoom (phone)')
  await check('gallery filters by subject', async () => {
    await p.goto(BASE + '/gallery')
    await p.getByRole('button', { name: 'Florals' }).click()
    const titles = await p.locator('.grid .tile .tile-title').allTextContents()
    assert(titles.length === 2 && titles.every((t) => /Morning Bloom|Meadow Hum/.test(t)), `got ${titles.join(', ')}`)
  })
  await check('tile opens a lightbox with its own URL; zoom; Escape closes', async () => {
    await p.locator('.grid .tile').first().click()
    await p.locator('dialog.modal[open]').waitFor()
    assert(/\/gallery\/morning-bloom$/.test(p.url()), 'URL ' + p.url())
    await p.getByRole('button', { name: 'Zoom in' }).click()
    assert((await p.getByRole('button', { name: 'Fit to screen' }).getAttribute('aria-pressed')) === 'true', 'zoom not pressed')
    await p.keyboard.press('Escape')
    await p.locator('dialog.modal[open]').waitFor({ state: 'detached' }).catch(() => {})
    await p.waitForURL(/\/gallery$/)
  })
  await check('piece URL works as a direct page with social preview', async () => {
    const r = await p.goto(BASE + '/cards/keep-going')
    assert(r?.status() === 200, 'status ' + r?.status())
    assert(await p.locator('meta[property="og:image"]').count(), 'no og:image')
    assert((await p.locator('h1').textContent())?.includes('Keep Going'), 'no title')
  })
  await check('cards page browsable', async () => {
    await p.goto(BASE + '/cards')
    assert((await p.locator('.grid .tile').count()) === 3, 'expected 3 cards')
  })

  console.log('2. Buy with Zelle only on available priced pieces')
  await check('available piece shows Buy with Zelle; sold piece does not', async () => {
    await p.goto(BASE + '/gallery/quiet-harbor')
    assert(await p.getByRole('button', { name: /Buy with Zelle/ }).count(), 'no buy button on available piece')
    await p.goto(BASE + '/gallery/after-the-rain')
    assert((await p.getByRole('button', { name: /Buy with Zelle/ }).count()) === 0, 'buy button on sold piece')
    assert(await p.getByRole('link', { name: 'Ask about this piece' }).count(), 'no ask link')
  })

  console.log('3/12. Zelle checkout creates order, reserves piece, sends two emails; placeholder warning')
  let orderCode = ''
  await check('checkout flow', async () => {
    const t = now()
    await p.goto(BASE + '/gallery/quiet-harbor')
    await p.getByRole('button', { name: /Buy with Zelle/ }).click()
    const dlg = p.locator('dialog[open]')
    await dlg.getByText(/Placeholder details:/).waitFor()
    const memo = await dlg.locator('code').nth(1).textContent()
    assert(/^Neely - Quiet Harbor \(N-[0-9A-Z]{4}\)$/.test(memo ?? ''), 'memo ' + memo)
    orderCode = memo!.match(/N-[0-9A-Z]{4}/)![0]
    await dlg.getByLabel('Your name').fill('Test Buyer')
    await dlg.getByLabel('Your email').fill('buyer@example.com')
    await dlg.getByLabel('Shipping address or pickup note').fill('Pickup please')
    await dlg.getByRole('button', { name: 'I have sent the payment' }).click()
    await dlg.getByRole('heading', { name: 'Thank you' }).waitFor()
    assert(await dlg.getByText(orderCode).count(), 'order code not shown')
    const { data: o } = await service.from('orders').select('*').eq('code', orderCode).single()
    assert(o?.status === 'awaiting_payment', 'order not created')
    assert((await piece('quiet-harbor')).status === 'reserved', 'piece not reserved')
    const kinds = (await emailsSince(t)).map((e) => e.kind).sort()
    assert(kinds.join() === 'order-buyer,order-owner', 'emails: ' + kinds.join())
  })
  await check('reserved piece no longer offers Buy with Zelle', async () => {
    await p.goto(BASE + '/gallery/quiet-harbor')
    assert((await p.getByRole('button', { name: /Buy with Zelle/ }).count()) === 0, 'still buyable')
    assert(await p.getByText('Reserved', { exact: true }).count(), 'no Reserved tag')
  })
  await check('second buyer cannot order a reserved piece (server check)', async () => {
    const r = await p.request.post(BASE + '/api/checkout/start', { data: { pieceId: (await piece('quiet-harbor')).id } })
    assert(r.status() === 409, 'status ' + r.status())
  })

  console.log('5. Messages and commission requests')
  await check('message creates inquiry and email', async () => {
    const t = now()
    await p.goto(BASE + '/contact?piece=mint-valley')
    assert((await p.getByRole('textbox', { name: 'Message' }).inputValue()).includes('Mint Valley'), 'not prefilled')
    await p.locator('#mn').fill('Mary Message')
    await p.locator('#me').fill('mary@example.com')
    await p.getByRole('button', { name: 'Send message' }).click()
    await p.getByText('Your message was received').waitFor()
    assert((await service.from('inquiries').select('id').eq('email', 'mary@example.com')).data?.length === 1, 'no inquiry')
    assert((await emailsSince(t)).some((e) => e.kind === 'message'), 'no email')
  })
  for (const withImage of [false, true]) {
    await check(`commission request ${withImage ? 'with a reference image (HEIC if available)' : 'without an image'}`, async () => {
      const t = now()
      const who = withImage ? 'cora-img@example.com' : 'cora@example.com'
      await p.goto(BASE + '/commissions')
      await p.locator('#cfn').fill('Cora Commission')
      await p.locator('#cfe').fill(who)
      await p.locator('#cft').selectOption('Pet portrait')
      await p.locator('#cfx').fill('Our dog in the garden.')
      if (withImage) {
        if (HEIC) await p.locator('#cfr').setInputFiles({ name: 'IMG_0001.HEIC', mimeType: '', buffer: readFileSync(HEIC) })
        else await p.locator('#cfr').setInputFiles({ name: 'ref.png', mimeType: 'image/png', buffer: readFileSync('public/flowers/rose.svg') })
      }
      await p.getByRole('button', { name: 'Send commission request' }).click()
      await p.getByText('Your commission request was received').waitFor({ timeout: 30000 })
      const { data } = await service.from('inquiries').select('*').eq('email', who).single()
      assert(data?.project_type === 'Pet portrait', 'no inquiry')
      if (withImage) assert(data.reference_image_path?.startsWith('requests/'), 'no reference image saved')
      assert((await emailsSince(t)).some((e) => e.kind === 'commission'), 'no email')
    })
  }
  await check('honeypot submissions are not saved', async () => {
    const r = await p.request.post(BASE + '/api/contact', { data: { name: 'Bot', email: 'bot@example.com', topic: 'Something else', message: 'spam', company: 'x' } })
    assert(r.ok(), 'status')
    assert(!(await service.from('inquiries').select('id').eq('email', 'bot@example.com')).data?.length, 'bot saved')
  })
  await check('server-side validation rejects bad input', async () => {
    const r = await p.request.post(BASE + '/api/contact', { data: { name: '', email: 'nope', topic: 'Hack', message: '' } })
    assert(r.status() === 400, 'status ' + r.status())
  })

  console.log('8. Unauthenticated access is blocked')
  await check('anon key cannot read drafts, orders, inquiries, private settings, email log', async () => {
    await service.from('pieces').update({ published: false }).eq('slug', 'lilac-hour')
    const { data: pcs } = await anon.from('pieces').select('slug')
    assert(!pcs?.some((x) => x.slug === 'lilac-hour'), 'draft visible')
    for (const t of ['orders', 'inquiries', 'private_settings', 'email_log', 'order_codes', 'admins', 'rate_limits']) {
      const { data } = await anon.from(t).select('*')
      assert(!data?.length, `${t} readable`)
    }
    const r = await anon.rpc('create_order', { p_code: 'N-AAAA', p_piece_id: pcs![0].slug, p_buyer_name: 'x', p_buyer_email: 'x', p_note: '', p_allow_cards: true })
    assert(r.error, 'create_order callable by anon')
    const { error: wErr } = await anon.from('pieces').update({ title: 'hacked' }).eq('slug', 'mint-valley').select()
    assert((await piece('mint-valley')).title === 'Mint Valley', 'anon write succeeded ' + wErr?.message)
    await service.from('pieces').update({ published: true }).eq('slug', 'lilac-hour')
  })
  await check('originals and reference images are private', async () => {
    const { data: refs } = await service.storage.from('references').list('requests', { limit: 10 })
    const month = refs?.[0]?.name
    const { data: files } = await service.storage.from('references').list(`requests/${month}`)
    const f = `requests/${month}/${files?.[0]?.name}`
    const pub = await fetch(`${url}/storage/v1/object/public/references/${f}`)
    const anonDl = await anon.storage.from('references').download(f)
    assert(pub.status >= 400 && anonDl.error, 'reference readable')
    const { data: orig } = await service.storage.from('originals').list('', { limit: 5 })
    assert((await anon.storage.from('originals').list('')).data?.length === 0 || !orig?.length, 'originals listable')
  })
  await check('studio pages and admin endpoints require sign-in', async () => {
    const ctx = await browser.newContext()
    const r = await ctx.request.get(BASE + '/studio/orders', { maxRedirects: 0 })
    assert([307, 308, 302, 303].includes(r.status()), 'studio status ' + r.status())
    const e = await ctx.request.get(BASE + '/studio/export')
    assert(e.status() === 401, 'export status ' + e.status())
    await ctx.close()
  })

  console.log('7/4. Studio on a phone: upload, publish, orders')
  await signIn(p)
  await check('upload a photo, add title and alt text, publish, see it live (< 2 min)', async () => {
    const start = Date.now()
    const file = HEIC ? { name: 'IMG_1234.HEIC', mimeType: '', buffer: readFileSync(HEIC) } : { name: 'new.png', mimeType: 'image/png', buffer: readFileSync('public/flowers/blue.svg') }
    await p.locator('input[type=file][multiple]').setInputFiles(file)
    await p.getByText('Uploaded').waitFor({ timeout: 30000 })
    await p.getByLabel('Title', { exact: true }).first().fill('Garden Gate')
    await p.getByLabel(/Alt text/).first().fill('Watercolor of a blue garden gate')
    await p.getByLabel('Subject').first().fill('Gardens')
    await p.getByLabel('Price ($)').first().fill('140')
    await p.getByRole('button', { name: 'Publish all' }).click()
    await p.getByText(/Published: 1 piece/).waitFor({ timeout: 60000 })
    const pub = await phone.newPage()
    await pub.goto(BASE + '/gallery')
    await pub.getByRole('heading', { name: 'Garden Gate' }).waitFor()
    await pub.getByRole('button', { name: 'Gardens' }).waitFor()
    await pub.close()
    const secs = (Date.now() - start) / 1000
    assert(secs < 120, `took ${secs}s`)
    console.log(`      (live after ${secs.toFixed(1)}s)`)
  })
  await check('publishing without alt text is refused', async () => {
    await p.locator('input[type=file][multiple]').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: readFileSync('public/flowers/lav.svg') })
    await p.getByRole('button', { name: 'Publish all' }).click()
    await p.getByText(/Add alt text/).waitFor()
    await p.getByRole('button', { name: 'Clear' }).click()
  })
  await check('setting a piece to Draft hides it from the public site', async () => {
    await p.goto(BASE + '/studio/work')
    await p.getByLabel('Shown').nth(await rowIndex(p, 'Lilac Hour')).selectOption('0')
    await waitSaved(p)
    const ctx = await browser.newContext()
    const r = await ctx.request.get(BASE + '/gallery/lilac-hour')
    const g = await (await ctx.request.get(BASE + '/gallery')).text()
    assert(r.status() === 404, 'draft page status ' + r.status())
    assert(!g.includes('Lilac Hour'), 'draft listed in gallery')
    await ctx.close()
    await p.getByLabel('Shown').nth(await rowIndex(p, 'Lilac Hour')).selectOption('1')
    await waitSaved(p)
  })
  await check('order appears in studio; Paid → Sold; Awaiting → Reserved; Cancelled → Available', async () => {
    await p.goto(BASE + '/studio/orders')
    const sel = p.getByLabel(`Status of order ${orderCode}`)
    await sel.selectOption('paid')
    await waitSaved(p)
    assert((await piece('quiet-harbor')).status === 'sold', 'not sold after Paid')
    await sel.selectOption('awaiting_payment')
    await waitSaved(p)
    assert((await piece('quiet-harbor')).status === 'reserved', 'not reserved')
    await sel.selectOption('cancelled')
    await waitSaved(p)
    assert((await piece('quiet-harbor')).status === 'available', 'not available after Cancelled')
  })
  await check('inquiries show badge counts and reference image', async () => {
    await p.goto(BASE + '/studio/inquiries')
    assert(await p.locator('.tabs .badge').count(), 'no badge')
    assert(await p.getByRole('img', { name: /Reference image from/ }).count(), 'no reference image')
  })

  console.log('6. Closing commissions')
  await check('closing removes the form and updates the home strip', async () => {
    await p.goto(BASE + '/studio/commissions')
    await p.getByLabel('Accepting commission requests').uncheck()
    await waitSaved(p)
    await p.goto(BASE + '/commissions')
    assert((await p.locator('#cfn').count()) === 0, 'form still shown')
    await p.getByText('Commissions are not open right now').waitFor()
    await p.goto(BASE + '/')
    await p.getByText('Commissions are currently closed').waitFor()
    await p.goto(BASE + '/studio/commissions')
    await p.getByLabel('Accepting commission requests').check()
    await waitSaved(p)
  })

  console.log('9. Hiding pages')
  await check('hiding Cards and Commissions removes nav links and redirects routes', async () => {
    await p.goto(BASE + '/studio/settings')
    await p.getByLabel('Show the Cards page').uncheck()
    await waitSaved(p)
    await p.getByLabel('Show the Commissions page').uncheck()
    await waitSaved(p)
    await p.goto(BASE + '/')
    assert((await p.locator('nav.nav a', { hasText: 'Cards' }).count()) === 0, 'Cards link')
    assert((await p.locator('nav.nav a', { hasText: 'Commissions' }).count()) === 0, 'Commissions link')
    assert((await p.locator('.strip').count()) === 0, 'commissions strip shown')
    await p.goto(BASE + '/cards')
    assert(new URL(p.url()).pathname === '/', 'cards not redirected')
    await p.goto(BASE + '/commissions')
    assert(new URL(p.url()).pathname === '/', 'commissions not redirected')
    await p.goto(BASE + '/cards/keep-going')
    assert(new URL(p.url()).pathname === '/', 'card page not redirected')
    await p.goto(BASE + '/studio/settings')
    await p.getByLabel('Show the Cards page').check()
    await waitSaved(p)
    await p.getByLabel('Show the Commissions page').check()
    await waitSaved(p)
  })

  console.log('10. Edits persist across reloads and devices')
  await check('content edit and accent color persist and render server-side', async () => {
    await p.goto(BASE + '/studio/content')
    const h = p.getByLabel('Headline')
    await h.fill('Watercolors from the studio')
    await h.blur()
    await waitSaved(p)
    await p.goto(BASE + '/studio/settings')
    await p.getByRole('button', { name: 'Sage green' }).click()
    await waitSaved(p)
    const other = await browser.newContext()
    const q = await other.newPage()
    await q.goto(BASE + '/')
    await q.getByRole('heading', { name: 'Watercolors from the studio' }).waitFor()
    const accent = await q.evaluate(() => document.documentElement.style.getPropertyValue('--accent'))
    assert(accent === '#4f7a5c', 'accent ' + accent)
    await other.close()
    await p.getByRole('button', { name: 'Dusty rose' }).click()
    await waitSaved(p)
    await p.goto(BASE + '/studio/content')
    await p.getByLabel('Headline').fill('Original watercolors by Neely')
    await p.getByLabel('Headline').blur()
    await waitSaved(p)
  })
  await check('Zelle contact replaced → placeholder warnings disappear', async () => {
    await p.goto(BASE + '/studio/settings')
    const c = p.getByLabel('Zelle email or mobile number')
    await c.fill('neely.real@bank-example.test')
    await c.blur()
    await waitSaved(p)
    const start = await p.request.post(BASE + '/api/checkout/start', { data: { pieceId: (await piece('mint-valley')).id } })
    assert((await start.json()).placeholder === false, 'still placeholder')
    await c.fill('neely-zelle@example.com')
    await c.blur()
    await waitSaved(p)
  })

  console.log('12. Open questions are editable in the studio')
  await check('no MVP / test-build banner on public pages', async () => {
    await p.goto(BASE + '/')
    assert((await p.getByText(/test build|MVP/i).count()) === 0, 'banner text still present')
  })
  await check('shipping text, page titles and Cards menu label', async () => {
    await p.goto(BASE + '/studio/settings')
    const ship = p.getByLabel('What buyers read at checkout')
    await ship.fill(`Free local pickup in Springfield. Shipping in the US is $15. (${Date.now()})`)
    await ship.blur()
    await waitSaved(p)
    const start = await p.request.post(BASE + '/api/checkout/start', { data: { pieceId: (await piece('mint-valley')).id } })
    assert((await start.json()).shippingText.includes('Free local pickup'), 'shipping text not in checkout')
    await p.goto(BASE + '/studio/settings')
    await p.getByLabel('What buyers read at checkout').fill(SITE_DEFAULTS.shipping.text)
    await p.getByLabel('What buyers read at checkout').blur()
    await waitSaved(p)
    await p.goto(BASE + '/studio/content')
    const nav = p.getByLabel('Cards menu label')
    await nav.fill('Cards & Prints')
    await nav.blur()
    await waitSaved(p)
    const gt = p.getByLabel('Gallery page title')
    await gt.fill('Original paintings')
    await gt.blur()
    await waitSaved(p)
    await p.goto(BASE + '/gallery')
    await p.getByRole('heading', { level: 1, name: 'Original paintings' }).waitFor()
    assert(await p.locator('nav.nav a', { hasText: 'Cards & Prints' }).count(), 'nav label not changed')
    await p.goto(BASE + '/studio/content')
    await p.getByLabel('Cards menu label').fill('Cards')
    await p.getByLabel('Cards menu label').blur()
    await waitSaved(p)
    await p.getByLabel('Gallery page title').fill('Watercolor gallery')
    await p.getByLabel('Gallery page title').blur()
    await waitSaved(p)
  })
  await check('custom accent color: dark accepted, too light refused', async () => {
    await p.goto(BASE + '/studio/settings')
    await p.locator('#accent-custom').fill('#f4c2d7')
    assert(await p.getByRole('button', { name: 'Use this color' }).isDisabled(), 'light color allowed')
    await p.locator('#accent-custom').fill('#1f4d3a')
    await p.getByRole('button', { name: 'Use this color' }).click()
    await waitSaved(p)
    const q = await (await browser.newContext()).newPage()
    await q.goto(BASE + '/')
    assert((await q.evaluate(() => document.documentElement.style.getPropertyValue('--accent'))) === '#1f4d3a', 'custom accent not applied')
    await q.context().close()
    await p.getByRole('button', { name: 'Dusty rose' }).click()
    await waitSaved(p)
  })
  await check('logo upload replaces the site name; remove restores it', async () => {
    await p.goto(BASE + '/studio/content')
    const png = await sharp({ create: { width: 600, height: 160, channels: 4, background: { r: 166, g: 93, b: 122, alpha: 1 } } }).png().toBuffer()
    await p.locator('#logo-file').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: png })
    await waitSaved(p)
    await p.goto(BASE + '/')
    await p.locator('header .logo img').waitFor()
    await p.goto(BASE + '/studio/content')
    await p.getByRole('button', { name: 'Remove logo' }).click()
    await p.getByRole('button', { name: 'Really remove?' }).click()
    await waitSaved(p)
    await p.goto(BASE + '/')
    assert((await p.locator('header .logo img').count()) === 0, 'logo still shown')
  })
  await check('website address and analytics settings reach the public site', async () => {
    await p.goto(BASE + '/studio/settings')
    await p.getByLabel('Your domain').fill('https://www.neelyart-test.com')
    await p.getByLabel('Your domain').blur()
    await waitSaved(p)
    await p.getByLabel('Plausible site domain').fill('neelyart-test.com')
    await p.getByLabel('Plausible site domain').blur()
    await waitSaved(p)
    const robots = await (await p.request.get(BASE + '/robots.txt')).text()
    assert(robots.includes('https://www.neelyart-test.com/sitemap.xml'), 'robots: ' + robots)
    await p.goto(BASE + '/about')
    assert(await p.locator('script[data-domain="neelyart-test.com"]').count(), 'analytics script missing')
    await p.goto(BASE + '/studio/settings')
    await p.getByLabel('Plausible site domain').fill('not a domain')
    await p.getByLabel('Plausible site domain').blur()
    await p.locator('.savebar .err').first().waitFor()
    await p.getByLabel('Plausible site domain').fill('')
    await p.getByLabel('Plausible site domain').blur()
    await waitSaved(p)
    await p.getByLabel('Your domain').fill('')
    await p.getByLabel('Your domain').blur()
    await waitSaved(p)
  })
  await check('notification address set in the studio receives the test email', async () => {
    await p.goto(BASE + '/studio/settings')
    await p.getByLabel('Send notifications to').fill('studio-inbox@example.com')
    await p.getByLabel('Send notifications to').blur()
    await waitSaved(p)
    const t = now()
    await p.getByRole('button', { name: /test email/i }).click()
    await waitSaved(p)
    const sent = await emailsSince(t)
    assert(sent.some((e) => e.kind === 'test' && e.to_address === 'studio-inbox@example.com'), 'test email went to ' + JSON.stringify(sent))
    await p.getByLabel('Send notifications to').fill('')
    await p.getByLabel('Send notifications to').blur()
    await waitSaved(p)
  })
  await check('email list: signup when on, listed and exported in the studio, closed when off', async () => {
    await p.goto(BASE + '/studio/settings')
    await p.getByLabel('Show an email signup at the bottom of every page').check()
    await waitSaved(p)
    const q = await (await browser.newContext({ ...devices['iPhone 13'] })).newPage()
    await q.goto(BASE + '/')
    await q.locator('#nl-email').fill('fan@example.com')
    await q.getByRole('button', { name: 'Sign up' }).click()
    await q.getByText('You are on the list.').waitFor()
    await q.locator('#nl-email').fill('fan@example.com')
    await q.getByRole('button', { name: 'Sign up' }).click()
    await q.getByText('You are on the list.').waitFor()
    await p.goto(BASE + '/studio/settings')
    await p.getByText('fan@example.com').waitFor()
    const csv = await (await p.request.get(BASE + '/studio/subscribers.csv')).text()
    assert(csv.includes('"fan@example.com"'), 'csv: ' + csv)
    const anonCsv = await (await q.request.get(BASE + '/studio/subscribers.csv')).status()
    assert(anonCsv === 401, 'csv open to visitors: ' + anonCsv)
    const { data: leaked } = await anon.from('subscribers').select('email')
    assert(!leaked?.length, 'anon can read subscribers')
    await p.getByLabel('Show an email signup at the bottom of every page').uncheck()
    await waitSaved(p)
    const closed = await q.request.post(BASE + '/api/subscribe', { data: { email: 'late@example.com' }, headers: { origin: BASE } })
    assert(closed.status() === 404, 'signup accepted while off: ' + closed.status())
    await q.context().close()
  })
  await check('studio members: add with temporary password, sign in, remove', async () => {
    await p.goto(BASE + '/studio/settings')
    await p.getByLabel('Add someone by email').fill('helper@example.com')
    await p.getByRole('button', { name: 'Give access' }).click()
    const code = await p.locator('p.ok code').textContent({ timeout: 20000 })
    assert(code && code.length >= 12, 'no temporary password')
    const ctx = await browser.newContext()
    const q = await ctx.newPage()
    await q.goto(BASE + '/studio/login')
    await q.getByLabel('Email').fill('helper@example.com')
    await q.getByLabel('Password').fill(code)
    await q.getByRole('button', { name: 'Sign in' }).click()
    await q.waitForURL(/\/studio\/work/)
    await p.reload()
    await p.locator('li', { hasText: 'helper@example.com' }).getByRole('button', { name: 'Remove' }).click()
    await p.getByRole('button', { name: 'Really remove helper@example.com?' }).click()
    await waitSaved(p)
    await q.goto(BASE + '/studio/orders')
    await q.waitForURL(/\/studio\/login/)
    await ctx.close()
  })

  console.log('11. Reduced motion and animations off')
  await check('prefers-reduced-motion stops background animation', async () => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' })
    const q = await ctx.newPage()
    await q.goto(BASE + '/')
    const anim = await q.evaluate(() => getComputedStyle(document.querySelector('.washes i')!).animationName)
    assert(anim === 'none', 'animation ' + anim)
    assert(await q.locator('h1').isVisible(), 'page not visible')
    await ctx.close()
  })

  assert(!errors.length, 'page errors: ' + errors.join('; '))
  await browser.close()
  console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed')
  process.exit(failures ? 1 : 0)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
