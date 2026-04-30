import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../store/auth'
import { useEntries } from '../store/entries'
import { useMeasurements } from '../store/measurements'
import { usePhotos } from '../store/photos'
import {
  remindersEnabled,
  requestPermissionAndEnable,
  setRemindersEnabled,
} from '../lib/reminders'

export function SettingsPage() {
  const { session, profile, signOut, refreshProfile } = useAuth()
  const { entries, loaded: entriesLoaded, load: loadEntries } = useEntries()
  const {
    measurements,
    loaded: measLoaded,
    load: loadMeas,
  } = useMeasurements()
  const { photos, loaded: photosLoaded, load: loadPhotos } = usePhotos()
  const navigate = useNavigate()

  const userId = session?.user.id

  useEffect(() => {
    if (!userId) return
    if (!entriesLoaded) void loadEntries(userId)
    if (!measLoaded) void loadMeas(userId)
    if (!photosLoaded) void loadPhotos(userId)
  }, [userId, entriesLoaded, loadEntries, measLoaded, loadMeas, photosLoaded, loadPhotos])

  if (!profile || !session) return null

  async function handleExport() {
    const backup = {
      exported_at: new Date().toISOString(),
      profile,
      entries,
      measurements,
      photos,
    }
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `backup-${format(new Date(), 'yyyy-MM-dd')}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function handleSignOut() {
    await signOut()
    navigate('/login')
  }

  return (
    <main className="min-h-screen bg-stone-50">
      <div className="mx-auto w-full max-w-md px-5 py-8 space-y-6">
        <header className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-stone-900">Paramètres</h1>
          <Link to="/" className="text-sm text-stone-500 hover:text-stone-700">
            Retour
          </Link>
        </header>

        <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-1">
          <p className="text-xs uppercase tracking-wider text-stone-400">
            Compte
          </p>
          <p className="text-sm text-stone-600">{session.user.email}</p>
        </section>

        <ProfileForm profile={profile} onSaved={refreshProfile} />

        <RemindersToggle />

        <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-4">
          <p className="text-xs uppercase tracking-wider text-stone-400">
            Données
          </p>
          <button
            onClick={handleExport}
            className="w-full rounded-lg border border-stone-300 bg-white px-4 py-3 text-sm font-medium text-stone-700 hover:bg-stone-50"
          >
            Exporter mes données (JSON)
          </button>
        </section>

        <button
          onClick={handleSignOut}
          className="w-full rounded-lg bg-red-600 px-4 py-3 text-white font-medium"
        >
          Se déconnecter
        </button>
      </div>
    </main>
  )
}

function ProfileForm({
  profile,
  onSaved,
}: {
  profile: NonNullable<ReturnType<typeof useAuth.getState>['profile']>
  onSaved: () => Promise<void>
}) {
  const [displayName, setDisplayName] = useState(profile.display_name)
  const [heightCm, setHeightCm] = useState(String(profile.height_cm))
  const [startWeightKg, setStartWeightKg] = useState(
    String(profile.start_weight_kg),
  )
  const [targetWeightKg, setTargetWeightKg] = useState(
    String(profile.target_weight_kg),
  )
  const [startDate, setStartDate] = useState(profile.start_date)
  const [submitting, setSubmitting] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    setSaved(false)
    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          display_name: displayName.trim(),
          height_cm: Number(heightCm),
          start_weight_kg: Number(startWeightKg),
          target_weight_kg: Number(targetWeightKg),
          start_date: startDate,
        })
        .eq('id', profile.id)
      if (updateError) throw updateError
      await onSaved()
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-4"
    >
      <p className="text-xs uppercase tracking-wider text-stone-400">Profil</p>

      <label className="block space-y-1">
        <span className="text-xs text-stone-500">Prénom</span>
        <input
          type="text"
          required
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          disabled={submitting}
          className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm text-stone-900 focus:border-stone-900 focus:outline-none disabled:opacity-50"
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="text-xs text-stone-500">Taille (cm)</span>
          <input
            type="number"
            required
            min={100}
            max={250}
            value={heightCm}
            onChange={(e) => setHeightCm(e.target.value)}
            disabled={submitting}
            className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm text-stone-900 focus:border-stone-900 focus:outline-none disabled:opacity-50"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs text-stone-500">Date début</span>
          <input
            type="date"
            required
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            disabled={submitting}
            className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm text-stone-900 focus:border-stone-900 focus:outline-none disabled:opacity-50"
          />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="text-xs text-stone-500">Poids départ (kg)</span>
          <input
            type="number"
            required
            step="0.1"
            min={30}
            max={300}
            inputMode="decimal"
            value={startWeightKg}
            onChange={(e) => setStartWeightKg(e.target.value)}
            disabled={submitting}
            className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm text-stone-900 focus:border-stone-900 focus:outline-none disabled:opacity-50"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs text-stone-500">Objectif (kg)</span>
          <input
            type="number"
            required
            step="0.1"
            min={30}
            max={300}
            inputMode="decimal"
            value={targetWeightKg}
            onChange={(e) => setTargetWeightKg(e.target.value)}
            disabled={submitting}
            className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm text-stone-900 focus:border-stone-900 focus:outline-none disabled:opacity-50"
          />
        </label>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-lg bg-stone-900 px-4 py-3 text-white font-medium disabled:opacity-50"
      >
        {submitting
          ? 'Enregistrement…'
          : saved
            ? 'Enregistré ✓'
            : 'Sauvegarder'}
      </button>
    </form>
  )
}

function RemindersToggle() {
  const [enabled, setEnabled] = useState(remindersEnabled)
  const notSupported = typeof Notification === 'undefined'

  async function handleToggle() {
    if (enabled) {
      setRemindersEnabled(false)
      setEnabled(false)
    } else {
      const ok = await requestPermissionAndEnable()
      setEnabled(ok)
    }
  }

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-3">
      <p className="text-xs uppercase tracking-wider text-stone-400">
        Rappels
      </p>
      {notSupported ? (
        <p className="text-sm text-stone-500">
          Les notifications ne sont pas supportées par ce navigateur.
        </p>
      ) : (
        <label className="flex items-center justify-between cursor-pointer">
          <div>
            <p className="text-sm text-stone-700">Rappels quotidiens</p>
            <p className="text-xs text-stone-400">
              Pesée 7h30 + photos le 1er du mois
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            onClick={handleToggle}
            className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors ${
              enabled ? 'bg-stone-900' : 'bg-stone-300'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                enabled ? 'translate-x-5 ml-0.5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </label>
      )}
    </section>
  )
}
