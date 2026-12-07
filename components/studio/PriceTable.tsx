'use client'
import { useSynced } from '@/lib/use-synced'
import { useRouter } from 'next/navigation'
import { saveSiteSetting } from '@/app/studio/actions'
import ConfirmButton from './ConfirmButton'
import { useSave } from './SaveStatus'

type Size = { size: string; from: string }

export default function PriceTable({ sizes }: { sizes: Size[] }) {
  const save = useSave()
  const router = useRouter()
  const [rows, setRows] = useSynced(sizes)

  async function commit(next: Size[]) {
    const before = rows
    setRows(next)
    const r = await save(saveSiteSetting('comm.sizes', next))
    if (!r.ok) setRows(before)
    else router.refresh()
  }
  const edit = (i: number, k: keyof Size, v: string) => setRows((l) => l.map((r, j) => (j === i ? { ...r, [k]: v } : r)))

  return (
    <>
      {rows.length === 0 && <p className="note">No sizes yet.</p>}
      {rows.map((r, i) => (
        <div className="sizes-row" key={i}>
          <label className="sr-only" htmlFor={`sz-${i}`}>
            Size {i + 1}
          </label>
          <input id={`sz-${i}`} value={r.size} onChange={(e) => edit(i, 'size', e.target.value)} onBlur={() => sizes[i]?.size !== r.size && commit(rows)} />
          <label className="sr-only" htmlFor={`szp-${i}`}>
            Starting price in dollars for size {i + 1}
          </label>
          <span aria-hidden="true">$</span>
          <input id={`szp-${i}`} type="number" min={0} value={r.from} onChange={(e) => edit(i, 'from', e.target.value)} onBlur={() => sizes[i]?.from !== r.from && commit(rows)} />
          <ConfirmButton label="Remove" confirmLabel="Really remove?" ariaLabel={`Remove size ${r.size}`} onConfirm={() => commit(rows.filter((_, j) => j !== i))} />
        </div>
      ))}
      <p>
        <button type="button" className="btn alt sm" onClick={() => commit([...rows, { size: 'New size', from: '0' }])}>
          Add a size
        </button>
      </p>
    </>
  )
}
