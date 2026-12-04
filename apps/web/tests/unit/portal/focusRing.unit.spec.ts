import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

// FP-31: gold (#f2b705) on white or ivory is 1.8 to 1; a focus ring needs 3 to 1 (WCAG 1.4.11). The walk found it on the editor toolbar and tabs.
// Gold is allowed as a focus colour only where the thing behind the ring is dark: the utility bar and the selected (forest) tab.
const css = fs.readFileSync(path.join(__dirname, '../../../src/modules/portal/portal.css'), 'utf8')
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1]!.trim(), body: m[2]! }))

describe('portal focus rings', () => {
  const gold = rules.filter((r) => /:focus-visible|:focus\b/.test(r.selector) && /(outline[^;]*|box-shadow[^;]*)var\(--gold\)/.test(r.body))
  it('uses gold for focus only on dark backgrounds', () => {
    expect(gold.length).toBeGreaterThan(0)
    for (const r of gold) expect(r.selector, r.selector).toMatch(/portal-util|aria-selected='true'|\.portal-skip/)
  })
  it('keeps a visible ring for everything else', () => {
    expect(rules.some((r) => r.selector === '.portal *:focus-visible' && /outline:\s*3px solid var\(--forest\)/.test(r.body))).toBe(true)
    for (const r of rules) expect(/:focus(-visible)?\b/.test(r.selector) && /outline:\s*(none|0)\b/.test(r.body) && !/\.auth-main/.test(r.selector), r.selector).toBe(false)
  })
})
