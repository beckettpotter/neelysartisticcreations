/**
 * Generated watercolor flowers for the background, ported from the prototype's flower()/PAL.
 * scripts/generate-flowers.ts writes them to public/flowers/*.svg so pages load them as cached
 * images. Replace those files with Neely's own scans if she supplies them.
 */
function rng(seed: number) {
  let s = seed
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}
const f1 = (n: number) => n.toFixed(1)
const PET = 'M0 0C-24 -14 -26 -50 0 -62C26 -50 24 -14 0 0Z'
const LEAF = 'M0 0C10 -9 28 -11 44 -2C28 9 10 9 0 0Z'

export const PALETTES = {
  rose: ['#e89ab5', '#f2b8c9', '#c8587f'],
  peach: ['#f4b08c', '#f8cdb4', '#d9784a'],
  lav: ['#b9a3dd', '#d3c4ea', '#8467b8'],
  butter: ['#f3d26b', '#f7e3a0', '#d9a21f'],
  blue: ['#8fb8de', '#b5d2ea', '#4f86b5'],
} as const

export function flowerSvg(pal: readonly string[], seed: number, petals: number): string {
  const r = rng(seed * 53 + 7)
  const sx = 100 + (r() - 0.5) * 24
  const ex = 100 + (r() - 0.5) * 24
  const stem = `<path d="M100 140C${f1(sx - 34)} 190 ${f1(sx + 28)} 244 ${f1(ex)} 298" stroke="#6f9a76" stroke-width="3.4" fill="none" stroke-opacity=".5" stroke-linecap="round"/>`
  const leaves =
    `<g transform="translate(101 214) rotate(-32) scale(1.15)"><path d="${LEAF}" fill="#7fae86" fill-opacity=".42" stroke="#5f8a6a" stroke-opacity=".5" stroke-width=".8"/><path d="${LEAF}" fill="#5f8a6a" fill-opacity=".22" transform="scale(.6 .5)"/></g>` +
    `<g transform="translate(98 250) scale(-1 1) rotate(-26)"><path d="${LEAF}" fill="#8fbb94" fill-opacity=".4" stroke="#5f8a6a" stroke-opacity=".5" stroke-width=".8"/></g>`
  let g = ''
  for (let i = 0; i < petals; i++) {
    const ang = (360 / petals) * i + (r() - 0.5) * 20
    const sc = 0.82 + r() * 0.34
    const col = pal[i % 2]
    g += `<g transform="translate(100 92) rotate(${f1(ang)}) scale(${f1(sc)})"><path d="${PET}" fill="${col}" fill-opacity=".5" stroke="${pal[2]}" stroke-opacity=".5" stroke-width="1"/><path d="${PET}" fill="${pal[2]}" fill-opacity=".2" transform="scale(.5)"/></g>`
  }
  let dots = ''
  for (let i = 0; i < 7; i++) {
    dots += `<circle cx="${f1(100 + (r() - 0.5) * 16)}" cy="${f1(92 + (r() - 0.5) * 16)}" r="${f1(1 + r() * 1.4)}" fill="#b8741f" fill-opacity=".6"/>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" width="200" height="300"><defs><filter id="wc" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="3" seed="${seed * 3 + 1}" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="6" result="d"/><feGaussianBlur in="d" stdDeviation=".7"/></filter></defs><g filter="url(#wc)">${stem}${leaves}${g}<circle cx="100" cy="92" r="10" fill="#f0c24a" fill-opacity=".75"/><circle cx="100" cy="92" r="4.5" fill="#d98a2b" fill-opacity=".6"/>${dots}</g></svg>`
}

/** Placement from the prototype's dressUp(). */
export const FLOWERS = [
  { file: 'peach', palette: 'peach', seed: 3, petals: 6, width: 210, style: { left: -34, top: 90 }, rotate: 12 },
  { file: 'rose', palette: 'rose', seed: 5, petals: 7, width: 310, style: { right: -34, bottom: -80 }, rotate: -10 },
  { file: 'lav', palette: 'lav', seed: 9, petals: 5, width: 220, style: { right: 170, bottom: -130 }, rotate: 8 },
  { file: 'blue', palette: 'blue', seed: 12, petals: 6, width: 150, style: { right: 16, top: 100 }, rotate: 14 },
  { file: 'butter', palette: 'butter', seed: 15, petals: 8, width: 170, style: { left: '44%', top: -120 }, rotate: 180 },
] as const
