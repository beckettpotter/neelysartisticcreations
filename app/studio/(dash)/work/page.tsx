import { requireAdminPage } from '@/lib/auth'
import WorkManager from '@/components/studio/WorkManager'
import type { Piece } from '@/lib/types'

export default async function WorkPage() {
  const { supabase } = await requireAdminPage()
  const { data, error } = await supabase
    .from('pieces')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return <WorkManager initial={(data ?? []) as Piece[]} />
}
