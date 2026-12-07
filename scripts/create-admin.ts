// Creates (or promotes) the studio admin. Run:
//   npm run create-admin -- neely@her-domain.com
// The password is read from the ADMIN_PASSWORD environment variable, or a strong one is generated
// and printed once. Sign-ups are disabled, so this is the only way to create the account.
import { randomBytes } from 'node:crypto'
import { adminClient } from '../lib/supabase/admin'

async function main() {
  const email = process.argv[2]
  if (!email || !email.includes('@')) {
    console.error('Usage: npm run create-admin -- <email>')
    process.exit(1)
  }
  const db = adminClient()
  const generated = !process.env.ADMIN_PASSWORD
  const password = process.env.ADMIN_PASSWORD || randomBytes(12).toString('base64url')

  // Find an existing user with this email.
  let userId: string | undefined
  for (let page = 1; page < 50 && !userId; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 })
    if (error) throw error
    userId = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase())?.id
    if (data.users.length < 200) break
  }

  if (userId) {
    if (process.env.ADMIN_PASSWORD) {
      const { error } = await db.auth.admin.updateUserById(userId, { password })
      if (error) throw error
      console.log('Existing user found; password updated.')
    } else {
      console.log('Existing user found; password left unchanged.')
    }
  } else {
    const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true })
    if (error) throw error
    userId = data.user.id
    console.log(`Created user ${email}.`)
    if (generated) console.log(`Temporary password (shown once, change it in Studio > Settings): ${password}`)
  }

  const { error } = await db.from('admins').upsert({ user_id: userId })
  if (error) throw error
  console.log('Admin access granted.')
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})
