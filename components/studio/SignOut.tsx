'use client'
import { browserClient } from '@/lib/supabase/browser'

export default function SignOut() {
  return (
    <button
      type="button"
      className="btn alt sm"
      onClick={async () => {
        await browserClient().auth.signOut()
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload clears the session
        window.location.assign('/studio/login')
      }}
    >
      Sign out
    </button>
  )
}
