'use client'
import { useSynced } from '@/lib/use-synced'
import { useRouter } from 'next/navigation'
import { setOrderStatus } from '@/app/studio/actions'
import { ORDER_STATUSES, formatDate, formatPrice, orderStatusLabel, zelleMemo } from '@/lib/format'
import type { Order, OrderStatus } from '@/lib/types'
import { useSave } from './SaveStatus'

export default function OrdersList({ initial }: { initial: Order[] }) {
  const save = useSave()
  const router = useRouter()
  const [orders, setOrders] = useSynced(initial)

  async function change(o: Order, status: OrderStatus) {
    const before = orders
    setOrders((l) => l.map((x) => (x.id === o.id ? { ...x, status } : x)))
    const r = await save(setOrderStatus(o.id, status), `Order ${o.code} marked ${orderStatusLabel(status)}`)
    if (!r.ok) setOrders(before)
    else router.refresh()
  }

  if (!orders.length) return <div className="empty">No orders yet. When someone taps Buy with Zelle and confirms they sent the payment, it shows up here.</div>
  return (
    <div className="olist">
      {orders.map((o) => (
        <article className="order" key={o.id} aria-labelledby={`o-${o.id}`}>
          <div className="row between">
            <h2 id={`o-${o.id}`}>
              {o.code} · {o.piece_title}
            </h2>
            <div>
              <label className="sr-only" htmlFor={`os-${o.id}`}>
                Status of order {o.code}
              </label>
              <select id={`os-${o.id}`} value={o.status} onChange={(e) => change(o, e.target.value as OrderStatus)} style={{ width: 'auto' }}>
                {ORDER_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <dl>
            <dt>Placed</dt>
            <dd>
              <time dateTime={o.created_at} suppressHydrationWarning>
                {formatDate(o.created_at)}
              </time>
            </dd>
            <dt>Amount</dt>
            <dd>
              <b>{formatPrice(o.amount_cents)}</b>
            </dd>
            <dt>Memo to look for</dt>
            <dd>{zelleMemo(o.piece_title, o.code)}</dd>
            <dt>Buyer</dt>
            <dd>
              {o.buyer_name}
              <br />
              <a href={`mailto:${o.buyer_email}?subject=${encodeURIComponent(`Your order ${o.code}`)}`}>{o.buyer_email}</a>
            </dd>
            {o.note && (
              <>
                <dt>Shipping or pickup</dt>
                <dd>{o.note}</dd>
              </>
            )}
          </dl>
        </article>
      ))}
    </div>
  )
}
