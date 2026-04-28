import { useEffect, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import { Link } from 'react-router-dom'
import { useAuth } from '../store/auth'
import { useMeasurements } from '../store/measurements'

const FIELDS = [
  { key: 'waist_cm', label: 'Taille (nombril)' },
  { key: 'hips_cm', label: 'Hanches' },
  { key: 'neck_cm', label: 'Cou' },
  { key: 'arm_cm', label: 'Bras contracté' },
  { key: 'bicep_cm', label: 'Biceps détendu' },
  { key: 'chest_cm', label: 'Poitrine' },
  { key: 'thigh_cm', label: 'Cuisse' },
] as const

type FieldKey = (typeof FIELDS)[number]['key']

export function MeasurementsPage() {
  const { session } = useAuth()
  const { measurements, loaded, load, insert } = useMeasurements()
  const userId = session?.user.id

  useEffect(() => {
    if (userId && !loaded) void load(userId)
  }, [userId, loaded, load])

  const [values, setValues] = useState<Record<FieldKey, string>>(
    () => Object.fromEntries(FIELDS.map((f) => [f.key, ''])) as Record<FieldKey, string>,
  )
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const hasAtLeastOne = FIELDS.some((f) => values[f.key] !== '')

  function updateField(key: FieldKey, val: string) {
    setValues((prev) => ({ ...prev, [key]: val }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!userId || !hasAtLeastOne) return

    const payload: Record<string, number | null> = {}
    for (const f of FIELDS) {
      const v = values[f.key]
      if (v !== '') {
        const num = Number(v)
        if (!Number.isFinite(num) || num <= 0) {
          setError(`Valeur invalide pour ${f.label}`)
          return
        }
        payload[f.key] = num
      }
    }

    setSubmitting(true)
    setError(null)
    try {
      const today = format(new Date(), 'yyyy-MM-dd')
      await insert(userId, today, payload)
      setValues(
        Object.fromEntries(FIELDS.map((f) => [f.key, ''])) as Record<FieldKey, string>,
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-stone-50">
      <div className="mx-auto w-full max-w-lg px-5 py-8 space-y-6">
        <header className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-stone-900">Mensurations</h1>
          <Link to="/" className="text-sm text-stone-500 hover:text-stone-700">
            Retour
          </Link>
        </header>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-4"
        >
          <p className="text-xs text-stone-500">
            Tour de taille = au nombril, détendu, après expiration
          </p>

          <div className="grid grid-cols-2 gap-3">
            {FIELDS.map((f) => (
              <label key={f.key} className="space-y-1">
                <span className="text-xs text-stone-500">{f.label}</span>
                <div className="relative">
                  <input
                    type="number"
                    step="0.1"
                    min={10}
                    max={300}
                    inputMode="decimal"
                    placeholder="—"
                    value={values[f.key]}
                    onChange={(e) => updateField(f.key, e.target.value)}
                    disabled={submitting}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm text-stone-900 focus:border-stone-900 focus:outline-none disabled:opacity-50"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-400">
                    cm
                  </span>
                </div>
              </label>
            ))}
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={submitting || !hasAtLeastOne}
            className="w-full rounded-lg bg-stone-900 px-4 py-3 text-white font-medium disabled:opacity-50"
          >
            {submitting ? 'Enregistrement…' : 'Enregistrer les mesures'}
          </button>
        </form>

        {loaded && measurements.length > 0 && (
          <div className="rounded-2xl border border-stone-200 bg-white shadow-sm overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-left text-xs text-stone-500">
                  <th className="px-4 py-3 font-medium">Date</th>
                  {FIELDS.map((f) => (
                    <th key={f.key} className="px-3 py-3 font-medium whitespace-nowrap">
                      {f.label.split(' ')[0]}
                    </th>
                  ))}
                  <th className="px-3 py-3 font-medium">T/H</th>
                </tr>
              </thead>
              <tbody>
                {measurements.map((m) => {
                  const ratio =
                    m.waist_cm != null && m.hips_cm != null
                      ? (m.waist_cm / m.hips_cm).toFixed(2)
                      : null
                  return (
                    <tr key={m.id} className="border-b border-stone-100 last:border-0">
                      <td className="px-4 py-2.5 text-stone-700 whitespace-nowrap">
                        {format(parseISO(m.date), 'd MMM yy', { locale: fr })}
                      </td>
                      {FIELDS.map((f) => {
                        const val = m[f.key as keyof typeof m] as number | null
                        return (
                          <td key={f.key} className="px-3 py-2.5 text-stone-600">
                            {val != null ? val : '—'}
                          </td>
                        )
                      })}
                      <td className="px-3 py-2.5 text-stone-600">
                        {ratio ?? '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {loaded && measurements.length === 0 && (
          <p className="text-center text-sm text-stone-400">
            Aucune mesure enregistrée
          </p>
        )}
      </div>
    </main>
  )
}
