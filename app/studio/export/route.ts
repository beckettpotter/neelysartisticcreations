import { NextResponse } from 'next/server'
import { checkAdmin } from '@/lib/auth'
import { adminClient } from '@/lib/supabase/admin'
import { BUCKET_ORIGINALS, BUCKET_REFERENCES } from '@/lib/storage'
import { imageUrl } from '@/lib/image-urls'

/** Backup download: all content and data as JSON, with links to every image (originals signed for 7 days). */
export async function GET() {
  const auth = await checkAdmin()
  if (!auth.ok) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  const db = auth.supabase
  const [pieces, orders, inquiries, site, priv, subscribers] = await Promise.all([
    db.from('pieces').select('*').order('sort_order'),
    db.from('orders').select('*').order('created_at'),
    db.from('inquiries').select('*').order('created_at'),
    db.from('site_settings').select('data').eq('id', 1).single(),
    db.from('private_settings').select('data').eq('id', 1).single(),
    db.from('subscribers').select('email, created_at').order('created_at'),
  ])
  const err = [pieces, orders, inquiries, site, priv, subscribers].find((r) => r.error)?.error
  if (err) return NextResponse.json({ error: err.message }, { status: 500 })

  const week = 7 * 24 * 3600
  const storage = adminClient().storage
  const originals = (pieces.data ?? []).map((p) => p.original_path).filter(Boolean) as string[]
  const refs = (inquiries.data ?? []).map((q) => q.reference_image_path).filter(Boolean) as string[]
  const [o, r] = await Promise.all([
    originals.length ? storage.from(BUCKET_ORIGINALS).createSignedUrls(originals, week) : { data: [] },
    refs.length ? storage.from(BUCKET_REFERENCES).createSignedUrls(refs, week) : { data: [] },
  ])
  const signed = new Map([...(o.data ?? []), ...(r.data ?? [])].map((x) => [x.path, x.signedUrl]))

  const body = {
    format: 'neely-site-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    note: 'Image links for originals and reference photos expire 7 days after export. Run `npm run backup` for a full offline copy including image files.',
    siteSettings: site.data?.data ?? {},
    privateSettings: priv.data?.data ?? {},
    pieces: (pieces.data ?? []).map((p) => ({
      ...p,
      displayImageUrl: imageUrl(p.image_path, 1600, 'jpg'),
      originalUrl: p.original_path ? signed.get(p.original_path) ?? null : null,
    })),
    orders: orders.data,
    inquiries: (inquiries.data ?? []).map((q) => ({ ...q, referenceImageUrl: q.reference_image_path ? signed.get(q.reference_image_path) ?? null : null })),
    subscribers: subscribers.data,
  }
  const date = new Date().toISOString().slice(0, 10)
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="studio-backup-${date}.json"`,
      'Cache-Control': 'no-store',
    },
  })
}
