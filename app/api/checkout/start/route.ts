import { fail, json, readJson, sameOrigin, TOO_MANY } from '@/lib/api'
import { isPlaceholderContact, zelleMemo } from '@/lib/format'
import { rateLimit } from '@/lib/ratelimit'
import { getPrivateSettings, getSiteSettings } from '@/lib/settings'
import { adminClient } from '@/lib/supabase/admin'
import { checkoutStartSchema } from '@/lib/validation'

/**
 * Step 1 of the Zelle flow: reserve a unique order code and return the pay-to details.
 * The Zelle contact is only ever sent from here, never in page source.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail('Forbidden', 403)
  const body = await readJson(req)
  const parsed = checkoutStartSchema.safeParse(body ?? {})
  if (!parsed.success) return fail('Invalid request.')
  if (!(await rateLimit('checkout-start', 20, 600))) return fail(TOO_MANY, 429)

  const [site, priv] = await Promise.all([getSiteSettings(), getPrivateSettings()])
  const zelle = priv.zelle
  if (!zelle.on || !zelle.contact.trim()) return fail('Online payment is not available right now. Please ask about this piece instead.', 409)

  const db = adminClient()
  const { data: piece } = await db
    .from('pieces')
    .select('id, kind, title, price_cents, status, published')
    .eq('id', parsed.data.pieceId)
    .maybeSingle()
  if (!piece || !piece.published || (piece.kind === 'card' && !site.show.cards)) return fail('This piece is not available.', 404)
  if (piece.status !== 'available' || !piece.price_cents || piece.price_cents <= 0) {
    return fail('Sorry, this piece is no longer available to buy. You can still ask about it.', 409)
  }

  const { data: code, error } = await db.rpc('reserve_order_code', { p_piece_id: piece.id })
  if (error || typeof code !== 'string') {
    console.error('reserve_order_code failed', error?.message)
    return fail('Checkout is not available right now. Please try again in a moment.', 500)
  }

  return json({
    code,
    memo: zelleMemo(piece.title, code),
    zelleName: zelle.name,
    zelleContact: zelle.contact,
    amountCents: piece.price_cents,
    placeholder: isPlaceholderContact(zelle.contact),
    shippingText: site.shipping.text,
  })
}
