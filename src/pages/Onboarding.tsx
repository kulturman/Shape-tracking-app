import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { supabase } from '../lib/supabase'
import { useAuth } from '../store/auth'

export function OnboardingPage() {
  const { session, profile, refreshProfile } = useAuth()
  const navigate = useNavigate()

  const [displayName, setDisplayName] = useState('')
  const [heightCm, setHeightCm] = useState('')
  const [startWeight, setStartWeight] = useState('')
  const [targetWeight, setTargetWeight] = useState('')
  const [startDate, setStartDate] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!session) return <Navigate to="/login" replace />
  if (profile) return <Navigate to="/" replace />

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!session) return
    setSubmitting(true)
    setError(null)
    try {
      const { error: insertError } = await supabase.from('profiles').insert({
        id: session.user.id,
        display_name: displayName.trim(),
        height_cm: Number(heightCm),
        start_weight_kg: Number(startWeight),
        target_weight_kg: Number(targetWeight),
        start_date: startDate,
      })
      if (insertError) throw insertError
      await refreshProfile()
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-stone-50 px-6 py-10">
      <form onSubmit={handleSubmit} className="mx-auto w-full max-w-sm space-y-6">
        <header className="text-center space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight text-stone-900">
            On commence
          </h1>
          <p className="text-sm text-stone-500">
            Quelques infos pour personnaliser ton suivi
          </p>
        </header>

        <div className="space-y-4">
          <Field label="Ton prénom">
            <input
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className={inputClass}
              autoFocus
            />
          </Field>
          <Field label="Taille (cm)">
            <input
              required
              type="number"
              min={100}
              max={250}
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Poids de départ (kg)">
            <input
              required
              type="number"
              step="any"
              min={30}
              max={300}
              value={startWeight}
              onChange={(e) => setStartWeight(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Objectif (kg)">
            <input
              required
              type="number"
              step="any"
              min={30}
              max={300}
              value={targetWeight}
              onChange={(e) => setTargetWeight(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Date de début">
            <input
              required
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-stone-900 px-4 py-3 text-white font-medium disabled:opacity-50"
        >
          {submitting ? 'Enregistrement…' : 'Commencer le suivi'}
        </button>

        {error && <p className="text-sm text-red-600 text-center">{error}</p>}
      </form>
    </main>
  )
}

const inputClass =
  'w-full rounded-lg border border-stone-300 bg-white px-4 py-3 text-stone-900 placeholder-stone-400 focus:border-stone-900 focus:outline-none'

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <label className="block space-y-1">
      <span className="text-sm text-stone-600">{label}</span>
      {children}
    </label>
  )
}
