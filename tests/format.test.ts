import { describe, expect, it } from 'vitest'
import { formatPrice, isPlaceholderContact, paragraphs, parsePriceToCents, safeUrl, slugify, zelleMemo } from '@/lib/format'
import { mergeSettings, SITE_DEFAULTS, PRIVATE_DEFAULTS } from '@/lib/settings-defaults'
import { isEditablePath, siteSettingsSchema } from '@/lib/settings-schema'
import { srcSet } from '@/lib/image-urls'

describe('format', () => {
  it('formats and parses prices in cents', () => {
    expect(formatPrice(12000)).toBe('$120')
    expect(formatPrice(1250)).toBe('$12.50')
    expect(formatPrice(0)).toBe('')
    expect(formatPrice(null)).toBe('')
    expect(parsePriceToCents('85')).toBe(8500)
    expect(parsePriceToCents('$1,085.50')).toBe(108550)
    expect(parsePriceToCents('')).toBeNull()
    expect(parsePriceToCents('abc')).toBeNull()
    expect(parsePriceToCents('-5')).toBeNull()
  })
  it('only allows http(s) links', () => {
    expect(safeUrl('https://instagram.com/neely')).toBe('https://instagram.com/neely')
    expect(safeUrl('javascript:alert(1)')).toBe('')
    expect(safeUrl('instagram.com/neely')).toBe('')
  })
  it('splits paragraphs on blank lines', () => {
    expect(paragraphs('One\nline two\n\n\nThree')).toEqual([['One', 'line two'], ['Three']])
  })
  it('flags placeholder contacts', () => {
    expect(isPlaceholderContact('neely-zelle@example.com')).toBe(true)
    expect(isPlaceholderContact('')).toBe(true)
    expect(isPlaceholderContact('(555) 010-0123')).toBe(true)
    expect(isPlaceholderContact('neely@gmail.com')).toBe(false)
    expect(isPlaceholderContact('+1 412 555 9876')).toBe(false)
  })
  it('builds the Zelle memo in the spec format', () => {
    expect(zelleMemo('Quiet Harbor', 'N-4F2A')).toBe('Neely - Quiet Harbor (N-4F2A)')
  })
  it('slugifies titles', () => {
    expect(slugify('Happy Birthday, Friend')).toBe('happy-birthday-friend')
    expect(slugify('Café & Roses!')).toBe('cafe-and-roses')
    expect(slugify('???')).toBe('piece')
  })
})

describe('settings', () => {
  it('defaults validate against the schema', () => {
    expect(siteSettingsSchema.safeParse(SITE_DEFAULTS).success).toBe(true)
    expect(PRIVATE_DEFAULTS.zelle.contact).toMatch(/example\.com$/)
  })
  it('merges stored values over defaults and ignores unknown keys', () => {
    const m = mergeSettings(SITE_DEFAULTS, { name: 'X', contact: { email: 'a@b.co' }, evil: 1, theme: { anim: 'yes' } })
    expect(m.name).toBe('X')
    expect(m.contact.email).toBe('a@b.co')
    expect(m.contact.phone).toBe(SITE_DEFAULTS.contact.phone)
    expect((m as unknown as Record<string, unknown>).evil).toBeUndefined()
    expect(m.theme.anim).toBe(true) // wrong type ignored
  })
  it('only allows known setting paths', () => {
    expect(isEditablePath('contact.email')).toBe(true)
    expect(isEditablePath('comm.sizes')).toBe(true)
    expect(isEditablePath('__proto__.x')).toBe(false)
    expect(isEditablePath('aboutImg')).toBe(false)
    expect(isEditablePath('contact.nope')).toBe(false)
  })
  it('rejects accent colors outside the presets and non-http links', () => {
    expect(siteSettingsSchema.safeParse({ ...SITE_DEFAULTS, theme: { ...SITE_DEFAULTS.theme, accent: 'red;}body{' } }).success).toBe(false)
    expect(siteSettingsSchema.safeParse({ ...SITE_DEFAULTS, contact: { ...SITE_DEFAULTS.contact, instagram: 'javascript:x' } }).success).toBe(false)
  })
})

describe('images', () => {
  it('never claims a larger width than the original', () => {
    expect(srcSet('p/1', 'webp', 700)).toMatch(/480\.webp 480w, .*960\.webp 700w$/)
  })
})

import { ACCENT_PRESETS, contrastRatio, isAccessibleAccent, isHostname } from '@/lib/format'

describe('accent colors', () => {
  it('accepts every preset', () => {
    for (const p of ACCENT_PRESETS) expect(isAccessibleAccent(p.value)).toBe(true)
  })
  it('rejects light colors and anything that is not #rrggbb', () => {
    expect(isAccessibleAccent('#f0c0d0')).toBe(false)
    expect(isAccessibleAccent('red')).toBe(false)
    expect(isAccessibleAccent('#a65d7a;background:url(x)')).toBe(false)
  })
  it('computes WCAG contrast', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0)
  })
})

describe('isHostname', () => {
  it('accepts domains only', () => {
    expect(isHostname('neelyart.com')).toBe(true)
    expect(isHostname('www.neely-art.co.uk')).toBe(true)
    expect(isHostname('https://neelyart.com')).toBe(false)
    expect(isHostname('x" onload="y')).toBe(false)
  })
})
