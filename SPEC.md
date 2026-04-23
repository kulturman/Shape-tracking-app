# Spec — App de tracking "Arnaud 2026"

**Contexte** : app web personnelle pour tracker une transformation physique (objectif -15 kg sur 10-12 mois, muscu 3-4x/semaine).
**Public** : 1 utilisateur principal + 2-3 personnes en lecture seule (partenaire, coach amateur).
**Budget temps** : 1 journée de dev intensive. Prioriser impitoyablement.
**Livrable** : PWA installable sur téléphone (iOS + Android), fonctionnelle offline pour la saisie, sync quand connexion.

---

## 1. Scope : IN vs OUT

### ✅ IN (MVP obligatoire)
- Saisie quotidienne du poids + graphique de tendance
- Saisie hebdo du tour de taille (+ mensuel : hanches, bras, cou)
- Saisie quotidienne humeur/énergie/sommeil (notes 1-5)
- Photos mensuelles (face, profil, dos) avec grille de comparaison
- Rappels locaux (notifications web) : pesée quotidienne 7h30, photos le 1er du mois 8h
- Export JSON de toutes les données (backup manuel)
- **Lien public en lecture seule** partageable (URL unique avec UUID secret)

### ❌ OUT (pas dans cette version)
- Authentification multi-utilisateurs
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
- React 18 + Vite + TypeScript
- Tailwind CSS (config minimale, pas de UI lib externe)
- Chart : `recharts` (simple, ça suffit)
- Date : `date-fns` (pas de moment.js)
- PWA : `vite-plugin-pwa` (service worker auto, manifest)
- Routing : `react-router-dom` v6
- State : `zustand` (pas de Redux, pas besoin)
- Forms : controlled components natifs, pas de lib

**Backend**
- **Supabase** (PostgreSQL + storage + API REST auto)
  - Table `entries` (données quotidiennes)
  - Table `measurements` (mensurations)
  - Table `photos` (métadonnées, les fichiers dans Supabase Storage)
  - Table `users` (1 seule ligne, identifiée par `user_uuid`)
- Pas d'auth Supabase : l'app génère au premier lancement un UUID stocké en localStorage. Cet UUID est utilisé dans toutes les requêtes et dans l'URL de partage.
- Row Level Security (RLS) activé : les lectures publiques sont filtrées par UUID fourni dans la query string.

**Hosting**
- Vercel ou Netlify (deploy depuis GitHub, gratuit)
- Supabase free tier (largement suffisant pour 1 utilisateur)

**Config à fournir par l'utilisateur avant dev**
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

---

## 3. Modèle de données

### Table `users`
```sql
id: uuid PRIMARY KEY DEFAULT gen_random_uuid()
created_at: timestamptz DEFAULT now()
display_name: text -- "Arnaud"
start_weight_kg: numeric -- 100
target_weight_kg: numeric -- 85
height_cm: integer -- 182
start_date: date -- '2026-04-20'
share_token: uuid DEFAULT gen_random_uuid() -- pour lien lecture seule
```

### Table `entries` (1 ligne par jour)
```sql
id: uuid PRIMARY KEY
user_id: uuid REFERENCES users(id)
date: date NOT NULL
weight_kg: numeric -- nullable (jours sans pesée)
mood: integer -- 1-5, nullable
energy: integer -- 1-5, nullable
sleep_quality: integer -- 1-5, nullable
sleep_hours: numeric -- optionnel
notes: text -- optionnel, court commentaire libre
created_at: timestamptz
UNIQUE(user_id, date)
```

### Table `measurements` (1 ligne par session de mesure)
```sql
id: uuid PRIMARY KEY
user_id: uuid REFERENCES users(id)
date: date NOT NULL
waist_cm: numeric -- tour de taille (nombril)
hips_cm: numeric -- tour de hanches
neck_cm: numeric -- tour de cou
arm_cm: numeric -- tour de bras contracté
chest_cm: numeric -- optionnel
thigh_cm: numeric -- optionnel
created_at: timestamptz
```

### Table `photos`
```sql
id: uuid PRIMARY KEY
user_id: uuid REFERENCES users(id)
date: date NOT NULL
angle: text -- 'face' | 'profile' | 'back'
storage_path: text -- chemin dans Supabase Storage
weight_at_photo_kg: numeric -- snapshot du poids du jour
created_at: timestamptz
```

### Policies RLS (Supabase)
- `users` : SELECT autorisé si `id = current_setting('request.jwt.claim.user_id')` OU si `share_token` fourni en query.
- `entries`, `measurements`, `photos` : SELECT/INSERT/UPDATE si `user_id` matche le user courant. SELECT seul autorisé avec `share_token` valide.

**Simplification pragmatique acceptée pour le MVP** : pas de JWT. L'`user_uuid` est passé en header custom `X-User-Id`. Les policies vérifient juste ce header. C'est pas Fort-Knox mais suffisant pour un usage perso — il faudrait connaître l'UUID d'Arnaud pour écrire dans ses données, et l'UUID n'apparaît jamais dans les liens publics (seulement le `share_token`).

---

## 4. Écrans

### 4.1 — Onboarding (premier lancement, une seule fois)
```
┌─────────────────────────────┐
│  Arnaud 2026                │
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
Crée la ligne dans `users`, stocke `user_uuid` + `share_token` en localStorage, redirige vers Home.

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
- Formulaire : waist, hips, neck, arm (chest/thigh optionnels)
- Historique sous forme de tableau simple avec dates en ligne et mesures en colonnes
- Ratio taille/hanches calculé automatiquement (affiché en dessous)
- Rappel visuel : "Tour de taille = au nombril, détendu, après expiration"

### 4.5 — Photos
- Upload de 3 photos (face, profile, back) en une session
- Compresser côté client avant upload (max 1200px de large, qualité 0.8)
- Storage Supabase : bucket `photos`, chemin `{user_id}/{date}/{angle}.jpg`
- Vue historique : grille chronologique, 3 photos par mois
- **Vue comparaison** : sélectionner 2 dates, afficher les 6 photos côte à côte (3 de chaque date)
- Rappel visuel dans la UI : "Même heure, même lumière, même lieu, slip/boxer"

### 4.6 — Paramètres
- Affiche prénom, taille, objectif, date de début (modifiables)
- **Bouton "Copier le lien de partage"** → copie `https://app.domain/share/{share_token}` dans le presse-papier
- **Bouton "Exporter mes données (JSON)"** → télécharge un fichier `arnaud-backup-{date}.json`
- Bouton "Régénérer le lien de partage" (invalide l'ancien)
- Toggle : activer/désactiver les rappels (pesée + photos mensuelles)

### 4.7 — Vue publique (lecture seule)
URL : `/share/{share_token}`
- Au chargement, résout le `share_token` → récupère `user_id` → charge les données
- **Mode lecture seule** : aucun bouton de saisie, pas de paramètres, pas d'export
- Affiche Home + graphique + historique mesures + photos (sans bouton d'upload)
- Bannière en haut : "👀 Vous consultez la progression de {display_name} en lecture seule"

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
- [ ] Un utilisateur peut faire l'onboarding puis saisir sa première pesée en moins de 30 secondes
- [ ] Les données saisies persistent après refresh (DB Supabase, pas localStorage seul)
- [ ] Le graphique affiche au moins 30 jours de données fictives (seed optionnel)
- [ ] Une photo peut être uploadée depuis le téléphone et s'affiche dans l'historique
- [ ] Le lien de partage ouvre une vue lecture seule sans exposer l'UUID privé
- [ ] L'export JSON télécharge un fichier valide contenant toutes les tables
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

1. Setup projet Vite + Tailwind + routing + Supabase client (30 min)
2. Créer le schéma SQL dans Supabase + seed de test (30 min)
3. Onboarding + génération UUID + localStorage (45 min)
4. Home + saisie poids + store Zustand (1h30)
5. Graphique avec recharts (45 min)
6. Page Mesures (1h)
7. Page Photos + Supabase Storage (1h30)
8. Page Paramètres + export JSON (30 min)
9. Vue publique `/share/:token` (45 min)
10. PWA config + notifications (45 min)
11. Deploy Vercel + tests sur mobile réel (30 min)

**Total estimé : 8h45 + 1h de marge = une longue journée de dev.** Si l'agent tombe sur un blocage > 45 min, il passe à l'étape suivante et documente dans le README.
