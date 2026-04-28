import { useEffect, useMemo, useRef, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import { Link } from 'react-router-dom'
import { useAuth } from '../store/auth'
import { useEntries, entryForDate } from '../store/entries'
import { usePhotos, photosByDate } from '../store/photos'
import type { Photo } from '../lib/database.types'

const ANGLES = ['face', 'profile', 'back'] as const
type Angle = (typeof ANGLES)[number]
const ANGLE_LABELS: Record<Angle, string> = {
  face: 'Face',
  profile: 'Profil',
  back: 'Dos',
}

export function PhotosPage() {
  const { session } = useAuth()
  const { entries, loaded: entriesLoaded, load: loadEntries } = useEntries()
  const { photos, loaded, load } = usePhotos()
  const userId = session?.user.id

  useEffect(() => {
    if (!userId) return
    if (!loaded) void load(userId)
    if (!entriesLoaded) void loadEntries(userId)
  }, [userId, loaded, load, entriesLoaded, loadEntries])

  const today = format(new Date(), 'yyyy-MM-dd')
  const todayWeight = useMemo(() => {
    const e = entryForDate(entries, today)
    return e?.weight_kg ?? null
  }, [entries, today])

  const grouped = useMemo(() => photosByDate(photos), [photos])
  const dates = useMemo(() => [...grouped.keys()].sort().reverse(), [grouped])

  const [compareA, setCompareA] = useState<string | null>(null)
  const [compareB, setCompareB] = useState<string | null>(null)
  const comparing = compareA !== null && compareB !== null

  return (
    <main className="min-h-screen bg-stone-50">
      <div className="mx-auto w-full max-w-lg px-5 py-8 space-y-6">
        <header className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-stone-900">Photos</h1>
          <Link to="/" className="text-sm text-stone-500 hover:text-stone-700">
            Retour
          </Link>
        </header>

        <UploadSection userId={userId!} date={today} weightKg={todayWeight} onUploaded={() => load(userId!)} />

        {comparing && compareA && compareB && (
          <CompareView
            dateA={compareA}
            dateB={compareB}
            photosA={grouped.get(compareA) ?? []}
            photosB={grouped.get(compareB) ?? []}
            onClose={() => { setCompareA(null); setCompareB(null) }}
          />
        )}

        {dates.length >= 2 && !comparing && (
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-wider text-stone-400">
              Comparer deux dates
            </p>
            <div className="flex gap-3">
              <select
                value={compareA ?? ''}
                onChange={(e) => setCompareA(e.target.value || null)}
                className="flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-700"
              >
                <option value="">Date 1</option>
                {dates.map((d) => (
                  <option key={d} value={d}>
                    {format(parseISO(d), 'd MMM yyyy', { locale: fr })}
                  </option>
                ))}
              </select>
              <select
                value={compareB ?? ''}
                onChange={(e) => setCompareB(e.target.value || null)}
                className="flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-700"
              >
                <option value="">Date 2</option>
                {dates.map((d) => (
                  <option key={d} value={d}>
                    {format(parseISO(d), 'd MMM yyyy', { locale: fr })}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {loaded && dates.length > 0 && (
          <div className="space-y-4">
            <p className="text-xs uppercase tracking-wider text-stone-400">
              Historique
            </p>
            {dates.map((date) => (
              <DateRow key={date} date={date} photos={grouped.get(date)!} />
            ))}
          </div>
        )}

        {loaded && dates.length === 0 && (
          <p className="text-center text-sm text-stone-400">
            Aucune photo enregistrée
          </p>
        )}
      </div>
    </main>
  )
}

function UploadSection({
  userId,
  date,
  weightKg,
  onUploaded,
}: {
  userId: string
  date: string
  weightKg: number | null
  onUploaded: () => void
}) {
  const { upload } = usePhotos()
  const [uploading, setUploading] = useState<Angle | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputRefs = useRef<Record<Angle, HTMLInputElement | null>>({
    face: null,
    profile: null,
    back: null,
  })

  async function handleFile(angle: Angle, file: File) {
    setUploading(angle)
    setError(null)
    try {
      await upload(userId, date, angle, file, weightKg)
      onUploaded()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur upload')
    } finally {
      setUploading(null)
    }
  }

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-4">
      <p className="text-xs text-stone-500">
        Même heure, même lumière, même lieu, slip/boxer
      </p>

      <div className="grid grid-cols-3 gap-3">
        {ANGLES.map((angle) => (
          <div key={angle} className="text-center">
            <button
              type="button"
              disabled={uploading !== null}
              onClick={() => inputRefs.current[angle]?.click()}
              className="w-full aspect-[3/4] rounded-xl border-2 border-dashed border-stone-300 bg-stone-50 flex flex-col items-center justify-center text-stone-400 hover:border-stone-400 hover:text-stone-500 disabled:opacity-50 transition-colors"
            >
              {uploading === angle ? (
                <span className="text-xs">Upload…</span>
              ) : (
                <>
                  <span className="text-2xl">+</span>
                  <span className="text-xs mt-1">{ANGLE_LABELS[angle]}</span>
                </>
              )}
            </button>
            <input
              ref={(el) => { inputRefs.current[angle] = el }}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void handleFile(angle, file)
                e.target.value = ''
              }}
            />
          </div>
        ))}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  )
}

function DateRow({ date, photos }: { date: string; photos: Photo[] }) {
  const byAngle = useMemo(() => {
    const map = new Map<Angle, Photo>()
    for (const p of photos) map.set(p.angle as Angle, p)
    return map
  }, [photos])

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <p className="text-sm font-medium text-stone-700 mb-3">
        {format(parseISO(date), 'd MMMM yyyy', { locale: fr })}
        {photos[0]?.weight_at_photo_kg != null && (
          <span className="ml-2 text-stone-400 font-normal">
            {photos[0].weight_at_photo_kg} kg
          </span>
        )}
      </p>
      <div className="grid grid-cols-3 gap-2">
        {ANGLES.map((angle) => {
          const photo = byAngle.get(angle)
          return photo ? (
            <PhotoThumb key={angle} photo={photo} />
          ) : (
            <div
              key={angle}
              className="aspect-[3/4] rounded-lg bg-stone-100 flex items-center justify-center text-xs text-stone-400"
            >
              {ANGLE_LABELS[angle]}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function PhotoThumb({ photo }: { photo: Photo }) {
  const { getUrl } = usePhotos()
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    void getUrl(photo.storage_path).then(setUrl)
  }, [photo.storage_path, getUrl])

  if (!url) {
    return (
      <div className="aspect-[3/4] rounded-lg bg-stone-100 animate-pulse" />
    )
  }

  return (
    <img
      src={url}
      alt={`${photo.angle} — ${photo.date}`}
      className="aspect-[3/4] w-full rounded-lg object-cover"
    />
  )
}

function CompareView({
  dateA,
  dateB,
  photosA,
  photosB,
  onClose,
}: {
  dateA: string
  dateB: string
  photosA: Photo[]
  photosB: Photo[]
  onClose: () => void
}) {
  const mapA = useMemo(() => {
    const m = new Map<Angle, Photo>()
    for (const p of photosA) m.set(p.angle as Angle, p)
    return m
  }, [photosA])

  const mapB = useMemo(() => {
    const m = new Map<Angle, Photo>()
    for (const p of photosB) m.set(p.angle as Angle, p)
    return m
  }, [photosB])

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-stone-700">Comparaison</p>
        <button
          onClick={onClose}
          className="text-xs text-stone-400 hover:text-stone-700"
        >
          Fermer
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 text-center text-xs text-stone-500">
        <span>{format(parseISO(dateA), 'd MMM yyyy', { locale: fr })}</span>
        <span>{format(parseISO(dateB), 'd MMM yyyy', { locale: fr })}</span>
      </div>

      {ANGLES.map((angle) => (
        <div key={angle} className="space-y-1">
          <p className="text-xs text-stone-400 text-center">
            {ANGLE_LABELS[angle]}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <CompareCell photo={mapA.get(angle)} />
            <CompareCell photo={mapB.get(angle)} />
          </div>
        </div>
      ))}
    </div>
  )
}

function CompareCell({ photo }: { photo?: Photo }) {
  if (!photo) {
    return (
      <div className="aspect-[3/4] rounded-lg bg-stone-100 flex items-center justify-center text-xs text-stone-400">
        —
      </div>
    )
  }
  return <PhotoThumb photo={photo} />
}
