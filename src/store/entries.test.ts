import { describe, it, expect } from 'vitest'
import { entryForDate } from './entries'
import type { Entry } from '../lib/database.types'

function makeEntry(overrides: Partial<Entry> = {}): Entry {
  return {
    id: 'test-id',
    user_id: 'user-1',
    date: '2026-04-27',
    weight_kg: null,
    mood: null,
    energy: null,
    sleep_quality: null,
    sleep_hours: null,
    notes: null,
    created_at: '2026-04-27T00:00:00Z',
    ...overrides,
  }
}

describe('entryForDate', () => {
  it('returns undefined for empty entries', () => {
    expect(entryForDate([], '2026-04-27')).toBeUndefined()
  })

  it('returns undefined when date not found', () => {
    const entries = [makeEntry({ date: '2026-04-25' })]
    expect(entryForDate(entries, '2026-04-27')).toBeUndefined()
  })

  it('returns the matching entry', () => {
    const entry = makeEntry({ date: '2026-04-27', weight_kg: 85.5 })
    const entries = [
      makeEntry({ id: 'a', date: '2026-04-25' }),
      entry,
      makeEntry({ id: 'b', date: '2026-04-26' }),
    ]
    expect(entryForDate(entries, '2026-04-27')).toBe(entry)
  })

  it('returns the first match if duplicates exist', () => {
    const first = makeEntry({ id: 'first', date: '2026-04-27' })
    const second = makeEntry({ id: 'second', date: '2026-04-27' })
    expect(entryForDate([first, second], '2026-04-27')).toBe(first)
  })
})
