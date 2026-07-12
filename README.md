# Arnaud 2026 — App de tracking pour ma forme

PWA personnelle pour suivre une transformation physique sur 10-12 mois : poids quotidien, mensurations hebdo/mensuelles, humeur/énergie/sommeil, photos mensuelles, et lien public en lecture seule.

Voir [SPEC.md](./SPEC.md) pour le cahier des charges complet.

---

## Stack

- **Frontend** : React 18 + Vite + TypeScript, Tailwind CSS, React Router v6
- **State** : Zustand
- **Charts** : recharts · **Dates** : date-fns
- **PWA** : vite-plugin-pwa
- **Backend** : Supabase (Postgres + Storage + REST)
- **Hosting** : Vercel (frontend) + Supabase free tier (backend)

---

## Setup local

### Prérequis
- Node.js ≥ 18
- Un projet Supabase (free tier suffit) — [créer un compte](https://supabase.com)

### Installation

```bash
git clone <repo-url>
cd Shape-tracking-app
npm install
cp .env.example .env.local
# remplir VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans .env.local
npm run dev
```

L'app tourne sur `http://localhost:5173`.

### Variables d'environnement

| Variable | Description |
|---|---|
| `VITE_SUPABASE_URL` | URL du projet Supabase (Settings → API) |
| `VITE_SUPABASE_ANON_KEY` | Clé publique anonyme (Settings → API) |

Ces variables sont exposées côté client (préfixe `VITE_`). **Ne jamais** commiter `.env.local` ni utiliser la `service_role` key côté client.

---

## Schéma Supabase

### 1. Exécuter le SQL

Dans Supabase Studio → SQL Editor, coller et exécuter :

```sql
-- Table users (1 seule ligne pour l'usage perso)
create table users (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  display_name text not null,
  start_weight_kg numeric not null,
  target_weight_kg numeric not null,
  height_cm integer not null,
  start_date date not null,
  share_token uuid default gen_random_uuid() unique
);

-- Entrées quotidiennes : poids, humeur, énergie, sommeil
create table entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  date date not null,
  weight_kg numeric,
  mood integer check (mood between 1 and 5),
  energy integer check (energy between 1 and 5),
  sleep_quality integer check (sleep_quality between 1 and 5),
  sleep_hours numeric,
  notes text,
  created_at timestamptz default now(),
  unique(user_id, date)
);

-- Mensurations (hebdo/mensuel)
create table measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  date date not null,
  waist_cm numeric,
  hips_cm numeric,
  neck_cm numeric,
  arm_cm numeric,
  chest_cm numeric,
  thigh_cm numeric,
  created_at timestamptz default now()
);

-- Photos mensuelles
create table photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  date date not null,
  angle text check (angle in ('face', 'profile', 'back')),
  storage_path text not null,
  weight_at_photo_kg numeric,
  created_at timestamptz default now()
);

-- Index utiles pour les graphiques
create index entries_user_date_idx on entries(user_id, date desc);
create index measurements_user_date_idx on measurements(user_id, date desc);
create index photos_user_date_idx on photos(user_id, date desc);
```

### 2. Storage

Dans Supabase Studio → Storage :
- Créer un bucket nommé `photos` (public : non)
- Chemin utilisé par l'app : `{user_id}/{date}/{angle}.jpg`

### 3. Row Level Security

Le MVP utilise une approche pragmatique sans JWT : l'`user_id` est passé via un header custom `X-User-Id`. Les lectures publiques se font via `share_token`.

Activer RLS sur les 4 tables puis ajouter les policies nécessaires (accès privé par `X-User-Id`, lecture seule par `share_token`). Voir SPEC §3 pour le détail.

---

## Commandes npm

```bash
npm run dev        # Dev server Vite
npm run build      # Build production (dist/)
npm run preview    # Preview du build local
npm run typecheck  # Vérification TypeScript stricte
```

---

## Déploiement Vercel

### Première fois

1. Pousser le repo sur GitHub
2. Sur [vercel.com](https://vercel.com) → Add New → Project → importer le repo
3. Framework : Vite (auto-détecté)
4. Build command : `npm run build` · Output dir : `dist`
5. Environment Variables : ajouter `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`
6. Deploy

### Déploiements suivants

Automatiques à chaque push sur `main`. Les previews sont générés pour chaque PR.

### Rewrites SPA

Vercel détecte Vite et gère les routes client-side. Si besoin, ajouter un `vercel.json` :

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

---

## Installation en PWA

- **iOS Safari** : Partager → Sur l'écran d'accueil
- **Android Chrome** : menu ⋮ → Installer l'application

Les notifications de rappel (pesée 7h30, photos le 1er du mois) nécessitent que l'app soit installée en PWA et/ou ouverte. Voir SPEC §5 pour les limites connues.

---

## Lien de partage

Chaque utilisateur dispose d'un `share_token` UUID généré à la création. L'URL `https://<domaine>/share/{share_token}` expose une vue lecture seule (poids, graphique, mensurations, photos) sans révéler l'UUID privé. Le token peut être régénéré depuis Paramètres (invalide l'ancien lien).

---

## Export / backup

Paramètres → **Exporter mes données (JSON)** télécharge `arnaud-backup-{date}.json` contenant toutes les entrées, mensurations et métadonnées photos. À faire régulièrement.

---

## Critères d'acceptation


Voir [SPEC.md §7](./SPEC.md). Résumé :

- Onboarding + première pesée < 30 s
- Données persistées en DB (pas localStorage seul)
- Graphique ≥ 30 jours affichable
- Upload photo depuis mobile fonctionnel
- Lien de partage sans exposition de l'UUID privé
- Export JSON valide
- Installable en PWA sur iOS + Android
- Mobile-first, pas de scroll horizontal sur 375px
- Zéro erreur console en build prod

---

## Idées V2

*(À alimenter au fil du dev — voir SPEC §8 non-négociable #2.)*

- Tracking des séances de muscu (charges, reps, RPE)
- Tracking nutrition / calories / macros
- Import JSON pour restaurer un backup
- Moyenne glissante 7 jours sur le graphique
- Thème sombre
- Notifications push natives via un service worker + VAPID
