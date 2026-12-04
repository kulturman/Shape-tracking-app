import { describe, it, expect } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useState } from 'react'
import { useSyncOnChange } from './use-sync-on-change'

function useForm(open: boolean, initial: string) {
  const [value, setValue] = useState('')
  useSyncOnChange([open, initial], () => {
    if (open) setValue(initial)
  })
  return { value, setValue }
}

describe('useSyncOnChange', () => {
  it('syncs on first render', () => {
    const { result } = renderHook(() => useForm(true, 'a'))
    expect(result.current.value).toBe('a')
  })

  it('does not sync while closed, then syncs when it opens', () => {
    const { result, rerender } = renderHook(
      ({ open }) => useForm(open, 'a'),
      { initialProps: { open: false } },
    )
    expect(result.current.value).toBe('')
    rerender({ open: true })
    expect(result.current.value).toBe('a')
  })

  it('re-syncs when a dependency changes', () => {
    const { result, rerender } = renderHook(
      ({ initial }) => useForm(true, initial),
      { initialProps: { initial: 'a' } },
    )
    rerender({ initial: 'b' })
    expect(result.current.value).toBe('b')
  })

  it('keeps user edits when deps are unchanged', () => {
    const { result, rerender } = renderHook(() => useForm(true, 'a'))
    result.current.setValue('edited')
    rerender()
    expect(result.current.value).toBe('edited')
  })
})
