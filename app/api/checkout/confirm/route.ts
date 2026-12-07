import { revalidateTag } from 'next/cache'
import { fail, honeypotTripped, json, readJson, sameOrigin, TOO_MANY } from '@/lib/api'
import { notifyAddress, replyToAddress, sendEmail } from '@/lib/email'
import { formatPrice, isPlaceholderContact, zelleMemo } from '@/lib/format'
import { rateLimit } from '@/lib/ratelimit'
import { getPrivateSettings, getSiteSettings, getSiteUrl } from '@/lib/settings'
import { adminClient } from '@/lib/supabase/admin'
import { checkoutConfirmSchema, firstError } from '@/lib/validation'

/**
 * Step 2: the buyer says "I have sent the payment". This creates the order and reserves the piece
 * in one database transaction. The payment itself is NOT verified: Neely checks her bank and marks
 * the order Paid in the studio.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail('Forbidden', 403)
  const body = await readJson(req)
  if (!body) return fail('Please check the form and try again.')
  if (honeypotTripped(body)) return fail('Please check the form and try again.')
  if (!(await rateLimit('checkout-confirm', 5, 600))) return fail(TOO_MANY, 429)

  const parsed = checkoutConfirmSchema.safeParse(body)
  if (!parsed.success) return fail(firstError(parsed.error))
  const b = parsed.data

  const [site, priv] = await Promise.all([getSiteSettings(), getPrivateSettings()])
  if (!priv.zelle.on || !priv.zelle.contact.trim()) return fail('Online payment is not available right now.', 409)

  const { data: order, error } = await adminClient()
    .rpc('create_order', {
      p_code: b.code,
      p_piece_id: b.pieceId,
      p_buyer_name: b.name,
      p_buyer_email: b.email,
      p_note: b.note,
      p_allow_cards: site.show.cards,
    })
    .single<{ code: string; piece_title: string; amount_cents: number }>()

  if (error || !order) {
    const msg = error?.message ?? ''
    if (msg.includes('piece_unavailable')) return fail('Sorry, this piece was just reserved by someone else or is no longer available. If you already sent money, please contact the studio.', 409)
    if (msg.includes('invalid_code')) return fail('This checkout expired. Please close it and tap Buy with Zelle again.', 409)
    console.error('create_order failed', msg)
    return fail('Your order could not be saved. Please try again, or contact the studio.', 500)
  }

  revalidateTag('pieces', { expire: 0 })

  const amount = formatPrice(order.amount_cents)
  const memo = zelleMemo(order.piece_title, order.code)
  const placeholder = isPlaceholderContact(priv.zelle.contact)
  await Promise.all([
    sendEmail({
      kind: 'order-buyer',
      to: b.email,
      replyTo: (await replyToAddress()) || (site.contact.email && !isPlaceholderContact(site.contact.email) ? site.contact.email : undefined),
      subject: `Your order ${order.code}: ${order.piece_title}`,
      text: [
        `Hello ${b.name},`,
        '',
        `Thank you for your order of "${order.piece_title}" (${amount}). The piece is reserved for you.`,
        '',
        `Order code: ${order.code}`,
        `Zelle to: ${priv.zelle.name} at ${priv.zelle.contact}`,
        `Amount: ${amount}`,
        `Memo: ${memo}`,
        '',
        placeholder ? 'Note: these Zelle details are placeholders. Do not send real money.\n' : '',
        'This email confirms your request, not your payment. Neely will check for your Zelle payment and email you once it has arrived.',
        '',
        `${site.name}`,
        (await getSiteUrl()),
      ].join('\n'),
    }),
    sendEmail({
      kind: 'order-owner',
      to: (await notifyAddress()),
      replyTo: b.email,
      subject: `New order ${order.code}: ${order.piece_title} (${amount})`,
      text: [
        `${b.name} <${b.email}> says they sent a Zelle payment.`,
        '',
        `Piece: ${order.piece_title}`,
        `Amount: ${amount}`,
        `Order code / memo: ${memo}`,
        b.note ? `Shipping or pickup note:\n${b.note}` : 'No shipping or pickup note.',
        '',
        'The piece is now marked Reserved. Check your bank for the payment, then mark the order Paid in the studio:',
        `${(await getSiteUrl())}/studio/orders`,
      ].join('\n'),
    }),
  ])

  return json({ ok: true, code: order.code })
}
