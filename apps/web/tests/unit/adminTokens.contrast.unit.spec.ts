import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Slice 3aw: the admin's own palette (src/admin/tokens.scss). Reads the four values from the file and checks the
 * pairs the admin actually draws, so a changed colour that breaks WCAG 2.2 AA fails here. Gold is only ever a fill
 * with navy text, or an icon on navy; gold text on ivory is not used (and would fail, which the last test shows).
 */
const scss = readFileSync(join(__dirname, '../../src/admin/tokens.scss'), 'utf8')
const val = (name: string): string => {
  const m = new RegExp(`--adm-${name}:\\s*(#[0-9a-fA-F]{6});`).exec(scss)
  if (!m) throw new Error(`--adm-${name} not found in tokens.scss`)
  return m[1]!
}

type Rgb = [number, number, number]
const rgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const mix = (a: Rgb, b: Rgb, pctA: number): Rgb =>
  [0, 1, 2].map((i) => a[i]! * pctA + b[i]! * (1 - pctA)) as Rgb
const lin = (v: number) => {
  const s = v / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}
const lum = ([r, g, b]: Rgb) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
const ratio = (x: Rgb, y: Rgb) => {
  const [hi, lo] = [Math.max(lum(x), lum(y)), Math.min(lum(x), lum(y))]
  return (hi + 0.05) / (lo + 0.05)
}

const navy = rgb(val('navy'))
const navy2 = rgb(val('navy-2'))
const gold = rgb(val('gold'))
const ivory = rgb(val('ivory'))
const white: Rgb = [255, 255, 255]
// --adm-on-navy-quiet: ivory 72% over navy. --adm-ivory-deep: navy 6% over ivory. --adm-gold-wash: gold 16% over ivory.
const quiet = mix(ivory, navy, 0.72)
const ivoryDeep = mix(navy, ivory, 0.06)
const goldWash = mix(gold, ivory, 0.16)
const goldDeep = mix(gold, [0, 0, 0], 0.88)

const pairs: Array<[string, Rgb, Rgb, number]> = [
  ['navy text on the ivory page', navy, ivory, 4.5],
  ['navy text on white cards', navy, white, 4.5],
  ['navy text on the banner and tinted rows', navy, ivoryDeep, 4.5],
  ['ivory menu text on navy', ivory, navy, 4.5],
  ['quiet menu text on navy', quiet, navy, 4.5],
  ['ivory text on the navy-2 tiles and active menu item', ivory, navy2, 4.5],
  ['white count on the navy-2 tiles', white, navy2, 4.5],
  ['quiet text on the navy-2 tiles (a zero count)', quiet, navy2, 4.5],
  ['navy text on a gold button', navy, gold, 4.5],
  ['navy text on a hovered gold button', navy, goldDeep, 4.5],
  ['navy text on the gold wash', navy, goldWash, 4.5],
  ['gold icon on navy-2 tiles (non-text)', gold, navy2, 3],
  ['gold focus ring on the navy menu (non-text)', gold, navy, 3],
  ['navy focus ring on ivory (non-text)', navy, ivory, 3],
]

describe('admin palette contrast (slice 3aw)', () => {
  it.each(pairs)('%s', (_label, fg, bg, min) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(min)
  })

  it('gold text on ivory would fail, which is why gold is never used as text on the page', () => {
    expect(ratio(gold, ivory)).toBeLessThan(3)
  })
})
