import { useState } from 'react'
import { useSyncOnChange } from '../lib/use-sync-on-change'

type Props = {
  open: boolean
  initialWeight: number | null
  onClose: () => void
  onSave: (weightKg: number) => Promise<void>
}

export function WeightModal({ open, initialWeight, onClose, onSave }: Props) {
  const [value, setValue] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useSyncOnChange([open, initialWeight], () => {
    if (open) {
      setValue(initialWeight !== null ? String(initialWeight) : '')
      setError(null)
    }
  })

  if (!open) return null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const num = Number(value)
    if (!Number.isFinite(num) || num <= 0) {
      setError('Entre un poids valide')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await onSave(num)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm px-4 py-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-xl font-bold text-stone-900">
          Pesée du jour
        </h2>
        <p className="mt-1 text-sm text-stone-500">
          À jeun, après les toilettes, sans vêtements
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="relative">
            <input
              type="number"
              step="any"
              min={20}
              max={300}
              required
              autoFocus
              inputMode="decimal"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="w-full rounded-xl border-2 border-stone-200 bg-stone-50 px-4 py-5 text-3xl font-bold text-stone-900 text-center focus:border-stone-900 focus:bg-white focus:outline-none transition-colors"
            />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-lg text-stone-400">
              kg
            </span>
          </div>

          {error && <p className="text-sm text-red-600 text-center">{error}</p>}

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-stone-300 bg-white px-4 py-3.5 text-stone-700 font-medium hover:bg-stone-50 transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-xl bg-stone-900 px-4 py-3.5 text-white font-semibold disabled:opacity-50 hover:bg-stone-800 transition-colors"
            >
              {submitting ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
