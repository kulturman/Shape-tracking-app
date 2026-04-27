export function deltaIsGood(delta: number, losing: boolean): boolean {
  if (delta === 0) return true
  return losing ? delta < 0 : delta > 0
}

export function formatDelta(delta: number): string {
  if (delta === 0) return '= 0 kg'
  const sign = delta > 0 ? '↑' : '↓'
  return `${sign} ${Math.abs(delta).toFixed(1)} kg`
}

export function avg7(weights: number[]): number | null {
  if (weights.length < 2) return null
  return weights.reduce((s, v) => s + v, 0) / weights.length
}
