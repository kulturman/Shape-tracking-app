# Spec — App de tracking "Arnaud 2026"

**Contexte** : app web pour tracker une transformation physique (objectif -15 kg sur 10-12 mois, muscu 3-4x/semaine).
**Public** : multi-utilisateurs — chaque personne crée un compte et ne voit que ses propres données.
**Budget temps** : 1 journée de dev intensive. Prioriser impitoyablement.
**Livrable** : PWA installable sur téléphone (iOS + Android), fonctionnelle offline pour la saisie, sync quand connexion.

---

## 1. Scope : IN vs OUT

### ✅ IN (MVP obligatoire)
- **Auth Supabase** : signup/login via magic link (email) + Google OAuth
- **Onboarding** : à la première connexion, l'utilisateur renseigne son profil (prénom, taille, poids départ, objectif, date début)
- Saisie quotidienne du poids + graphique de tendance
- Saisie hebdo du tour de taille (+ mensuel : hanches, bras, cou)
- Saisie quotidienne humeur/énergie/sommeil (notes 1-5)
- Photos mensuelles (face, profil, dos) avec grille de comparaison
- Rappels locaux (notifications web) : pesée quotidienne 7h30, photos le 1er du mois 8h
- Export JSON de toutes les données (backup manuel)

### ❌ OUT (pas dans cette version)
- Lien public en lecture seule (déplacé en V2 — voir section 10)
- Tracking des séances de muscu (charges, reps) → sera ajouté en V2
- Tracking nutrition / calories / macros
- Notifications push natives iOS/Android
- Thème sombre
- i18n (français only)
- Analytics ou tracking

### ⚠️ STRETCH (si temps restant en fin de journée)
- Import JSON pour restaurer un backup
- Moyenne glissante 7 jours sur le graphique de poids
- Photos compressées automatiquement avant upload

---

## 2. Stack technique

**Frontend**
- React 19 + Vite 8 + TypeScript (strict)
- Tailwind CSS v4 via `@tailwindcss/vite` (config minimale, pas de UI lib externe)
- Chart : `recharts` (simple, ça suffit)
- Date : `date-fns` (pas de moment.js)
- PWA : `vite-plugin-pwa` (service worker auto, manifest)
- Routing : `react-router-dom` v7
- State : `zustand` (pas de Redux, pas besoin)
- Forms : controlled components natifs, pas de lib

**Tests** (à ajouter plus tard, pas dans le scope initial)
- `vitest` (intégration Vite native) + `@testing-library/react` + `@testing-library/jest-dom` + `@testing-library/user-event`
- `jsdom` comme env DOM ; `msw` pour mocker l'API Supabase
- Stratégie : tests d'intégration sur les écrans clés (Login, Onboarding, Home modal) + tests unitaires sur la logique pure (deltas, formats, store entries upsert/insert). Pas de E2E Playwright pour le MVP.

**Backend**
- **Supabase** (PostgreSQL + Auth + Storage + API REST auto)
  - **Auth** : magic link (email OTP) + Google OAuth — gérée par `supabase.auth`
  - Table `profiles` (1 ligne par utilisateur, FK vers `auth.users.id`)
  - Table `entries` (données quotidiennes)
  - Table `measurements` (mensurations)
  - Table `photos` (métadonnées, les fichiers dans Supabase Storage)
- **Row Level Security (RLS)** activé sur toutes les tables. Les policies utilisent `auth.uid()` — chaque utilisateur ne peut lire/écrire que ses propres données. Les requêtes non authentifiées sont rejetées.

**Hosting**
- Vercel ou Netlify (deploy depuis GitHub, gratuit)
- Supabase free tier (largement suffisant pour 1 utilisateur)

**Config à fournir par l'utilisateur avant dev**
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- Provider Google OAuth configuré dans Supabase Dashboard (Authentication → Providers → Google) avec un Client ID/Secret depuis Google Cloud Console
- URLs de redirect autorisées dans Supabase : `http://localhost:5173` (dev) + URL de prod

---

## 3. Modèle de données

### Table `profiles` (1 ligne par utilisateur, créée à l'onboarding)
```sql
id: uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
created_at: timestamptz DEFAULT now()
display_name: text NOT NULL
start_weight_kg: numeric NOT NULL
target_weight_kg: numeric NOT NULL
height_cm: integer NOT NULL
start_date: date NOT NULL DEFAULT current_date
```

### Table `entries` (1 ligne par jour)
```sql
id: uuid PRIMARY KEY DEFAULT gen_random_uuid()
user_id: uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
date: date NOT NULL
weight_kg: numeric -- nullable (jours sans pesée)
mood: integer -- 1-5, nullable
energy: integer -- 1-5, nullable
sleep_quality: integer -- 1-5, nullable
sleep_hours: numeric -- optionnel
notes: text -- optionnel, court commentaire libre
created_at: timestamptz DEFAULT now()
UNIQUE(user_id, date)
```

### Table `measurements` (1 ligne par session de mesure)
Toutes les mensurations sont **optionnelles** : l'utilisateur saisit ce qu'il a sous la main. Une contrainte CHECK garantit qu'au moins une mesure est renseignée par ligne (pas de ligne vide).
```sql
id: uuid PRIMARY KEY DEFAULT gen_random_uuid()
user_id: uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
date: date NOT NULL
waist_cm: numeric -- tour de taille (nombril), nullable
hips_cm: numeric -- tour de hanches, nullable
neck_cm: numeric -- tour de cou, nullable
arm_cm: numeric -- tour de bras contracté, nullable
bicep_cm: numeric -- tour de biceps détendu, nullable
chest_cm: numeric -- tour de poitrine, nullable
thigh_cm: numeric -- tour de cuisse, nullable
created_at: timestamptz DEFAULT now()
CHECK (
  waist_cm IS NOT NULL OR hips_cm IS NOT NULL OR neck_cm IS NOT NULL
  OR arm_cm IS NOT NULL OR bicep_cm IS NOT NULL OR chest_cm IS NOT NULL
  OR thigh_cm IS NOT NULL
)
```

### Table `photos`
```sql
id: uuid PRIMARY KEY DEFAULT gen_random_uuid()
user_id: uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
date: date NOT NULL
angle: text NOT NULL -- 'face' | 'profile' | 'back'
storage_path: text NOT NULL -- chemin dans Supabase Storage
weight_at_photo_kg: numeric -- snapshot du poids du jour
created_at: timestamptz DEFAULT now()
```

### Policies RLS (Supabase)

Toutes les tables ont RLS activé. Les policies utilisent `auth.uid()` — la requête n'est exécutée que si l'utilisateur est authentifié et n'accède qu'à ses propres lignes.

```sql
-- profiles
CREATE POLICY "select_own_profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "insert_own_profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "update_own_profile" ON profiles FOR UPDATE USING (auth.uid() = id);

-- entries, measurements, photos (mêmes 3 policies, avec auth.uid() = user_id)
CREATE POLICY "select_own" ON entries FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "insert_own" ON entries FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "update_own" ON entries FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "delete_own" ON entries FOR DELETE USING (auth.uid() = user_id);
-- (idem pour measurements et photos)
```

**Storage** : bucket `photos` privé. Policy : `auth.uid()::text = (storage.foldername(name))[1]` — chaque utilisateur ne peut lire/écrire que dans son sous-dossier `{user_id}/...`.

---

## 4. Écrans

### 4.0 — Auth (login/signup)
Page `/login` accessible aux utilisateurs non authentifiés.
- Champ email + bouton "Recevoir un lien magique"
- Bouton "Continuer avec Google"
- Au retour OAuth / clic sur magic link, Supabase établit la session ; l'app vérifie si un profil existe :
  - **Profil absent** → redirige vers `/onboarding`
  - **Profil présent** → redirige vers `/` (Home)
- Bouton "Se déconnecter" disponible depuis Paramètres.
- Toutes les routes hors `/login` et `/auth/callback` sont protégées par un guard qui redirige vers `/login` si pas de session.

### 4.1 — Onboarding (première connexion, une seule fois)
```
┌─────────────────────────────┐
│  Bienvenue                  │
│                             │
│  Ton prénom  [___________]  │
│  Taille (cm) [___________]  │
│  Poids départ [__________]  │
│  Objectif    [___________]  │
│  Date début  [2026-04-20 ]  │
│                             │
│  [  Commencer le suivi  ]   │
└─────────────────────────────┘
```
Crée la ligne dans `profiles` (id = `auth.uid()`), redirige vers Home.

### 4.2 — Home (tableau de bord)
Vue principale. Tout doit être visible en une scroll légère.
```
┌─────────────────────────────┐
│  Arnaud — Jour 2 / ~360     │
│                             │
│  ┌───────────────────────┐  │
│  │ POIDS AUJOURD'HUI     │  │
│  │   99.2 kg             │  │
│  │   ↓ 0.8 kg vs départ  │  │
│  │                       │  │
│  │   [ Saisir pesée ]    │  │
│  └───────────────────────┘  │
│                             │
│  ┌───────────────────────┐  │
│  │ TENDANCE 30J          │  │
│  │   [graphique courbe]  │  │
│  └───────────────────────┘  │
│                             │
│  ┌───────────────────────┐  │
│  │ HUMEUR/ÉNERGIE/SOMMEIL│  │
│  │ Humeur   ○○●○○        │  │
│  │ Énergie  ○●○○○        │  │
│  │ Sommeil  ○○○●○        │  │
│  │ [ Valider journée ]   │  │
│  └───────────────────────┘  │
│                             │
│  ┌───────────────────────┐  │
│  │ PROCHAINES ACTIONS    │  │
│  │ • Mesures dim. 26/04  │  │
│  │ • Photos dim. 03/05   │  │
│  └───────────────────────┘  │
└─────────────────────────────┘
```

Règles :
- Le bouton "Saisir pesée" ouvre un modal avec un input numérique (step 0.1).
- Si le poids du jour est déjà saisi, afficher le chiffre + bouton "Modifier".
- Le delta vs départ est en vert si descendant, en rouge si montant.
- La section humeur/énergie utilise des **dots cliquables 1-5**, pas des sliders.

### 4.3 — Graphique (page dédiée)
Page séparée accessible depuis Home ou via tab.
- Graphique linéaire `recharts` avec les données de poids
- Filtres : 7 jours / 30 jours / 90 jours / tout
- Si stretch goal OK : moyenne glissante 7 jours en surimpression (ligne plus épaisse)
- Axe Y : poids en kg, axe X : dates
- Ligne horizontale pointillée pour le poids cible (85 kg)

### 4.4 — Mesures
Page dédiée à la saisie + historique des mensurations.
- Formulaire : waist, hips, neck, arm, bicep, chest, thigh — **tous optionnels**, l'utilisateur saisit ce qu'il veut
- Au moins une mesure doit être renseignée pour pouvoir valider la session (contrainte UI + DB)
- Historique sous forme de tableau simple avec dates en ligne et mesures en colonnes ; les cellules vides sont affichées comme `—`
- Ratio taille/hanches calculé automatiquement et affiché uniquement si les deux valeurs sont présentes
- Rappel visuel : "Tour de taille = au nombril, détendu, après expiration"

### 4.5 — Photos
- Upload de 3 photos (face, profile, back) en une session
- Compresser côté client avant upload (max 1200px de large, qualité 0.8)
- Storage Supabase : bucket `photos`, chemin `{user_id}/{date}/{angle}.jpg`
- Vue historique : grille chronologique, 3 photos par mois
- **Vue comparaison** : sélectionner 2 dates, afficher les 6 photos côte à côte (3 de chaque date)
- Rappel visuel dans la UI : "Même heure, même lumière, même lieu, slip/boxer"

### 4.6 — Paramètres
- Affiche email du compte, prénom, taille, objectif, date de début (modifiables)
- **Bouton "Exporter mes données (JSON)"** → télécharge un fichier `backup-{date}.json` contenant les données du user courant
- Toggle : activer/désactiver les rappels (pesée + photos mensuelles)
- **Bouton "Se déconnecter"**

---

## 5. Rappels (notifications)

**Approche pragmatique** : utiliser l'API Notification + localStorage pour gérer le scheduling côté client.

- Au premier lancement, proposer `Notification.requestPermission()`
- Si accepté, enregistrer 2 rappels récurrents :
  1. Tous les jours à 7h30 : "Pesée du matin" avec deep link vers le modal de saisie
  2. Le 1er de chaque mois à 8h00 : "Photos mensuelles 📸"
- **Limite connue** : les notifications web ne marchent que si l'app est installée en PWA et/ou ouverte. C'est acceptable pour un usage quotidien.
- **Fallback** : afficher un toast dans l'app "N'oublie pas la pesée du jour" si l'utilisateur ouvre l'app entre 7h30 et 10h sans avoir pesé.

---

## 6. UX / Design

**Ton** : calme, minimal, motivant. Pas de gamification agressive. Pas de badges, pas de streaks numérotés. L'app est un outil, pas un jeu.

**Palette** : beige/crème en fond, accents terracotta ou olive (ne pas partir sur du bleu SaaS générique). Typographie : un serif élégant pour les grands chiffres (ex : Fraunces, Newsreader), sans-serif propre pour le reste (pas Inter ni Roboto — préférer IBM Plex Sans, Work Sans, ou System UI).

**Mobile first**. Toute la UI doit être utilisable avec un pouce sur un écran de 375px de large. Boutons minimum 44px de haut. Pas de tableaux qui dépassent.

**Animations** : discrètes. Transitions entre tabs en fade 200ms. Pas de parallax, pas de hero animations.

---

## 7. Critères d'acceptation

L'agent a terminé quand :
- [ ] Un nouvel utilisateur peut s'inscrire (magic link OU Google), faire l'onboarding et saisir sa première pesée en moins de 60 secondes
- [ ] Deux utilisateurs distincts ne voient jamais les données l'un de l'autre (vérifié manuellement)
- [ ] Les requêtes non authentifiées vers les tables sont rejetées par RLS
- [ ] Les données saisies persistent après refresh (DB Supabase, pas localStorage seul)
- [ ] Le graphique affiche au moins 30 jours de données fictives (seed optionnel)
- [ ] Une photo peut être uploadée depuis le téléphone et s'affiche dans l'historique
- [ ] L'export JSON télécharge un fichier valide contenant les données du user courant
- [ ] L'app s'installe en PWA sur iOS Safari et Android Chrome (manifest + icons)
- [ ] Aucune erreur console en production build
- [ ] Le design est mobile-first et fonctionne sans scroll horizontal sur 375px

---

## 8. Non-négociables

- **Pas de dépendance à un service payant** dans le MVP (Supabase free tier, Vercel free tier)
- **Pas d'ajout de features non listées ici** même si "ça ne prend que 10 min" — si l'agent identifie quelque chose d'utile, il l'ajoute à une section `## Idées V2` à la fin du README, sans coder
- **Code lisible** : TypeScript strict, components < 150 lignes, pas de classNames sur 10 lignes
- **README.md** fourni avec : setup local, variables d'environnement requises, commandes de déploiement Vercel, schéma SQL à exécuter dans Supabase

---

## 9. Ordre d'exécution recommandé

1. Setup projet Vite + Tailwind + routing + Supabase client (30 min) ✅
2. Créer le schéma SQL dans Supabase + RLS + config providers auth (Google OAuth) (45 min)
3. Auth (login magic link + Google) + guard de routes + onboarding profil (1h30)
4. Home + saisie poids + store Zustand (1h30)
5. Graphique avec recharts (45 min)
6. Page Mesures (1h)
7. Page Photos + Supabase Storage (1h30)
8. Page Paramètres + export JSON + déconnexion (30 min)
9. PWA config + notifications (45 min)
10. Deploy Vercel + tests sur mobile réel (30 min)

**Total estimé : 9h15 + 1h de marge.** Si l'agent tombe sur un blocage > 45 min, il passe à l'étape suivante et documente dans le README.

---

## 10. Idées V2 (post-MVP)

- **Lien public en lecture seule** : générer un `share_token` (UUID séparé du user_id) côté `profiles`, exposer une route `/share/:token` qui résout le token → user_id → charge les données en lecture seule. Nécessite des policies RLS dédiées (probablement via une RPC `get_shared_profile(token uuid)` qui bypass RLS de manière contrôlée). Mode lecture seule UI : pas de boutons de saisie, bannière "Vous consultez la progression de X en lecture seule".
- **Tracking des séances de muscu** : table `workouts` + `exercises` + `sets` avec charges et reps.
- **Tracking nutrition** : calories et macros quotidiens.
- **Notifications push natives** (iOS/Android) au lieu des notifications web.
- **Thème sombre**.
- **Import JSON** pour restaurer un backup.
- **Moyenne glissante 7 jours** sur le graphique de poids.
- **Compression auto des photos** côté client avant upload.
