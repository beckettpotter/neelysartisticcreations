// Full offline backup: database rows as JSON plus every stored image file.
// Run: npm run backup   (writes to backups/<timestamp>/)
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { adminClient } from '../lib/supabase/admin'

const db = adminClient()
const out = join('backups', new Date().toISOString().replace(/[:.]/g, '-'))

async function listAll(bucket: string, prefix = ''): Promise<string[]> {
  const { data, error } = await db.storage.from(bucket).list(prefix, { limit: 1000 })
  if (error) throw error
  const files: string[] = []
  for (const item of data ?? []) {
    const path = prefix ? `${prefix}/${item.name}` : item.name
    if (item.id === null) files.push(...(await listAll(bucket, path)))
    else files.push(path)
  }
  return files
}

async function main() {
  mkdirSync(out, { recursive: true })
  for (const table of ['pieces', 'orders', 'order_codes', 'inquiries', 'site_settings', 'private_settings', 'admins', 'email_log', 'subscribers']) {
    const { data, error } = await db.from(table).select('*')
    if (error) throw new Error(`${table}: ${error.message}`)
    writeFileSync(join(out, `${table}.json`), JSON.stringify(data, null, 2))
    console.log(`${table}: ${data?.length ?? 0} rows`)
  }
  for (const bucket of ['public-images', 'originals', 'references']) {
    const files = await listAll(bucket)
    for (const f of files) {
      const { data, error } = await db.storage.from(bucket).download(f)
      if (error || !data) throw new Error(`${bucket}/${f}: ${error?.message}`)
      const dest = join(out, 'storage', bucket, f)
      mkdirSync(dirname(dest), { recursive: true })
      writeFileSync(dest, Buffer.from(await data.arrayBuffer()))
    }
    console.log(`${bucket}: ${files.length} files`)
  }
  console.log(`Backup written to ${out}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
