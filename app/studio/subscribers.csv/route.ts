import { checkAdmin } from '@/lib/auth'

/** Email list as CSV, for pasting into an email service. Admin only. */
export async function GET() {
  const auth = await checkAdmin()
  if (!auth.ok) return new Response('Not signed in', { status: 401 })
  const { data, error } = await auth.supabase.from('subscribers').select('email, created_at').order('created_at')
  if (error) return new Response(error.message, { status: 500 })
  // Quote every cell, and defuse anything a spreadsheet would run as a formula.
  const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? "'" + v : v).replace(/"/g, '""')}"`
  const csv = ['email,signed_up', ...(data ?? []).map((r) => `${cell(r.email)},${cell(r.created_at)}`)].join('\r\n') + '\r\n'
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="email-list.csv"',
      'Cache-Control': 'no-store',
    },
  })
}
