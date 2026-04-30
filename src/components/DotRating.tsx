type Props = {
  value: number | null
  onChange: (value: number) => void
  disabled?: boolean
  color?: 'amber' | 'orange' | 'indigo' | 'stone'
}

const COLORS = {
  stone: { active: 'border-stone-900 bg-stone-900', inactive: 'border-stone-300' },
  amber: { active: 'border-amber-500 bg-amber-500', inactive: 'border-amber-200' },
  orange: { active: 'border-orange-500 bg-orange-500', inactive: 'border-orange-200' },
  indigo: { active: 'border-indigo-500 bg-indigo-500', inactive: 'border-indigo-200' },
}

export function DotRating({ value, onChange, disabled, color = 'stone' }: Props) {
  const palette = COLORS[color]
  return (
    <div className="flex gap-2.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={disabled}
          onClick={() => onChange(n)}
          className={`h-8 w-8 rounded-full border-2 transition-all duration-150 ${
            value !== null && n <= value
              ? `${palette.active} scale-110`
              : `${palette.inactive} bg-white hover:scale-105`
          } disabled:opacity-50`}
          aria-label={`${n} sur 5`}
        />
      ))}
    </div>
  )
}
