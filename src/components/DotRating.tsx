type Props = {
  value: number | null
  onChange: (value: number) => void
  disabled?: boolean
}

export function DotRating({ value, onChange, disabled }: Props) {
  return (
    <div className="flex gap-2">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={disabled}
          onClick={() => onChange(n)}
          className={`h-8 w-8 rounded-full border-2 transition-colors ${
            value !== null && n <= value
              ? 'border-stone-900 bg-stone-900'
              : 'border-stone-300 bg-white hover:border-stone-400'
          } disabled:opacity-50`}
          aria-label={`${n} sur 5`}
        />
      ))}
    </div>
  )
}
