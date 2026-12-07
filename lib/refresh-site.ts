/** For scripts: ask the running site to drop its cached pages. Prints a hint if the site isn't reachable. */
export async function refreshSite() {
  const site = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, '')
  try {
    const res = await fetch(`${site}/api/revalidate`, {
      method: 'POST',
      headers: { authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}` },
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    console.log(`Refreshed cached pages on ${site}.`)
  } catch (e) {
    console.log(`Could not refresh ${site} (${(e as Error).message}). Restart or redeploy the site to show the changes now.`)
  }
}
