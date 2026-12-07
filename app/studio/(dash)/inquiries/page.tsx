import { requireAdminPage } from '@/lib/auth'
import { adminClient } from '@/lib/supabase/admin'
import { BUCKET_REFERENCES } from '@/lib/storage'
import InquiriesList from '@/components/studio/InquiriesList'
import type { Inquiry } from '@/lib/types'

export default async function InquiriesPage() {
  const { supabase } = await requireAdminPage()
  const { data, error } = await supabase.from('inquiries').select('*').order('created_at', { ascending: false }).limit(500)
  if (error) throw new Error(error.message)
  const list = (data ?? []) as Inquiry[]
  // Reference images are private: show them through short-lived signed URLs.
  const paths = list.map((q) => q.reference_image_path).filter((p): p is string => !!p)
  const urls: Record<string, string> = {}
  if (paths.length) {
    const { data: signed } = await adminClient().storage.from(BUCKET_REFERENCES).createSignedUrls(paths, 3600)
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls[s.path] = s.signedUrl
  }
  return (
    <>
      <h2 style={{ fontSize: '1.3rem' }}>Inquiries</h2>
      <InquiriesList initial={list.map((q) => ({ ...q, refUrl: q.reference_image_path ? urls[q.reference_image_path] : undefined }))} />
    </>
  )
}
