import { useState } from 'react'

// Run `sync` (typically a few setState calls that reset a form) whenever one
// of `deps` changes, including on first render.
//
// This replaces `useEffect(() => { setX(...) }, deps)`: setting state in an
// effect renders once with stale values and then again. Adjusting state while
// rendering is the pattern React recommends ("you might not need an effect"):
// React discards the in-progress render and immediately re-renders with the
// new state, so the UI never shows the stale values. Deps are compared with
// Object.is, exactly like useEffect.
export function useSyncOnChange(deps: readonly unknown[], sync: () => void) {
  const [prev, setPrev] = useState<readonly unknown[] | null>(null)
  if (prev === null || deps.some((d, i) => !Object.is(d, prev[i]))) {
    setPrev(deps)
    sync()
  }
}
