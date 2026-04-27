import { describe, it, expect } from 'vitest'
import { deltaIsGood, formatDelta, avg7 } from './weight'

describe('deltaIsGood', () => {
  it('returns true when delta is 0 regardless of direction', () => {
    expect(deltaIsGood(0, true)).toBe(true)
    expect(deltaIsGood(0, false)).toBe(true)
  })

  it('returns true when losing weight and delta is negative', () => {
    expect(deltaIsGood(-2.5, true)).toBe(true)
  })

  it('returns false when losing weight and delta is positive', () => {
    expect(deltaIsGood(1.0, true)).toBe(false)
  })

  it('returns true when gaining weight and delta is positive', () => {
    expect(deltaIsGood(3.0, false)).toBe(true)
  })

  it('returns false when gaining weight and delta is negative', () => {
    expect(deltaIsGood(-1.0, false)).toBe(false)
  })
})

describe('formatDelta', () => {
  it('formats zero delta', () => {
    expect(formatDelta(0)).toBe('= 0 kg')
  })

  it('formats positive delta with up arrow', () => {
    expect(formatDelta(2.3)).toBe('↑ 2.3 kg')
  })

  it('formats negative delta with down arrow', () => {
    expect(formatDelta(-1.5)).toBe('↓ 1.5 kg')
  })

  it('rounds to one decimal place', () => {
    expect(formatDelta(-0.15)).toBe('↓ 0.1 kg')
    expect(formatDelta(3.789)).toBe('↑ 3.8 kg')
  })
})

describe('avg7', () => {
  it('returns null with fewer than 2 values', () => {
    expect(avg7([])).toBeNull()
    expect(avg7([80])).toBeNull()
  })

  it('computes average of provided values', () => {
    expect(avg7([80, 82])).toBe(81)
    expect(avg7([90, 88, 89])).toBeCloseTo(89, 1)
  })

  it('computes average of 7 values', () => {
    const weights = [80, 79.5, 79.8, 80.2, 79.1, 79.9, 80.5]
    const expected = weights.reduce((s, v) => s + v, 0) / 7
    expect(avg7(weights)).toBeCloseTo(expected, 5)
  })
})
