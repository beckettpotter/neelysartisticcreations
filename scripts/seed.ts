// Seeds the sample paintings and cards from the prototype (generated watercolor washes).
// Run: npm run seed            (skips if pieces already exist)
//      npm run seed -- --force (deletes all pieces, orders and inquiries first)
// Sample content is for development only. Replace it with Neely's real work before launch.
import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { adminClient } from '../lib/supabase/admin'
import { storePieceImage, uniqueSlug } from '../lib/pieces-admin'
import { BUCKET_PUBLIC, removeFolder } from '../lib/storage'
import { refreshSite } from '../lib/refresh-site'

/** The prototype's paint(): soft blurred ellipses with a ragged displacement edge. */
function paint(seed: number, w: number, h: number): string {
  const pal = ['#f5a9c2', '#f9c6a5', '#fbe08a', '#a8dfc0', '#9ccbee', '#c2b0e8']
  let r = seed * 9301 + 49297
  const rnd = () => {
    r = (r * 9301 + 49297) % 233280
    return r / 233280
  }
  let out = ''
  for (let i = 0; i < 7; i++) {
    out += `<ellipse cx="${Math.round(rnd() * w)}" cy="${Math.round(rnd() * h)}" rx="${Math.round(w * (0.15 + rnd() * 0.3))}" ry="${Math.round(h * (0.12 + rnd() * 0.28))}" fill="${pal[Math.floor(rnd() * pal.length)]}" opacity="${(0.45 + rnd() * 0.4).toFixed(2)}" transform="rotate(${Math.round(rnd() * 80 - 40)} ${w / 2} ${h / 2})"/>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><filter id="b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${Math.round(w / 16)}"/></filter><filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="3" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="22"/></filter></defs><rect width="100%" height="100%" fill="#fffdf9"/><g filter="url(#g)"><g filter="url(#b)">${out}</g></g></svg>`
}

const WATERCOLORS: [string, string, string, string, number][] = [
  ['Morning Bloom', 'Florals', 'A first light wash of peony pink.', '8 x 10 in', 120],
  ['Quiet Harbor', 'Landscapes', 'Boats resting under a lavender sky.', '11 x 14 in', 185],
  ['After the Rain', 'Skies', 'Cool blues bleeding into warm peach.', '9 x 12 in', 95],
  ['Meadow Hum', 'Florals', 'Wildflowers, loosely and happily.', '8 x 8 in', 70],
  ['Lilac Hour', 'Skies', 'The sky just before it goes dark.', '10 x 14 in', 150],
  ['Mint Valley', 'Landscapes', 'Rolling hills in soft green.', '9 x 12 in', 110],
]
const CARDS: [string, string, string, string, number][] = [
  ['You Are Enough', 'Inspiration', 'A small reminder in watercolor.', '5 x 7 in', 8],
  ['Happy Birthday, Friend', 'Greeting', 'A floral birthday card.', '5 x 7 in', 8],
  ['Keep Going', 'Inspiration', 'For a hard Monday.', '4 x 6 in', 6],
]

async function main() {
  const db = adminClient()
  const force = process.argv.includes('--force')
  const { count } = await db.from('pieces').select('id', { count: 'exact', head: true })
  if (count && !force) {
    console.log(`There are already ${count} pieces. Use --force to replace everything with sample content.`)
    return
  }
  if (force) {
    const { data: old } = await db.from('pieces').select('id, image_path')
    await db.from('orders').delete().not('id', 'is', null)
    await db.from('order_codes').delete().not('code', 'is', null)
    await db.from('inquiries').delete().not('id', 'is', null)
    await db.from('pieces').delete().not('id', 'is', null)
    for (const p of old ?? []) await removeFolder(BUCKET_PUBLIC, p.image_path)
  }

  let n = 1
  let order = 0
  const all = [
    ...WATERCOLORS.map((a, i) => ({ kind: 'watercolor' as const, a, w: 640, h: i % 2 ? 520 : 760, i })),
    ...CARDS.map((a, i) => ({ kind: 'card' as const, a, w: 520, h: 680, i })),
  ]
  for (const item of all) {
    const [title, subject, description, size, price] = item.a
    const png = await sharp(Buffer.from(paint(n++, item.w, item.h))).png().toBuffer()
    const id = randomUUID()
    const img = await storePieceImage(id, png)
    const { error } = await db.from('pieces').insert({
      id,
      slug: await uniqueSlug(db, title),
      kind: item.kind,
      title,
      subject,
      description,
      size,
      year: '2026',
      price_cents: price * 100,
      status: item.kind === 'watercolor' && item.i === 2 ? 'sold' : 'available',
      alt_text: item.kind === 'card' ? `Watercolor card titled ${title}` : `Abstract watercolor wash titled ${title}`,
      featured: item.kind === 'watercolor' && item.i < 3,
      published: true,
      sort_order: order++,
      ...img,
    })
    if (error) throw new Error(`${title}: ${error.message}`)
    console.log(`Seeded ${item.kind}: ${title}`)
  }
  console.log('Done. Sample content is placeholder art for development.')
  await refreshSite()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
