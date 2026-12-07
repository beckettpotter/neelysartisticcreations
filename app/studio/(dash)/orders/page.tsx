import { requireAdminPage } from '@/lib/auth'
import OrdersList from '@/components/studio/OrdersList'
import type { Order } from '@/lib/types'

export default async function OrdersPage() {
  const { supabase } = await requireAdminPage()
  const { data, error } = await supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(500)
  if (error) throw new Error(error.message)
  return (
    <>
      <h2 style={{ fontSize: '1.3rem' }}>Orders</h2>
      <p className="note">
        Zelle payments go from the buyer&rsquo;s bank straight to yours, and this site cannot see them. Check your bank app for the order code in the memo, then mark the order Paid here.
        Paid or Shipped marks the piece Sold; Cancelled puts a reserved piece back on sale.
      </p>
      <OrdersList initial={(data ?? []) as Order[]} />
    </>
  )
}
