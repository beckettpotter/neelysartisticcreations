// Writes the background flowers to public/flowers. Run: npm run flowers
import { mkdirSync, writeFileSync } from 'node:fs'
import { FLOWERS, PALETTES, flowerSvg } from '../lib/flowers'

mkdirSync('public/flowers', { recursive: true })
for (const f of FLOWERS) {
  const svg = flowerSvg(PALETTES[f.palette], f.seed, f.petals)
  writeFileSync(`public/flowers/${f.file}.svg`, svg)
  console.log(`public/flowers/${f.file}.svg ${svg.length} bytes`)
}
