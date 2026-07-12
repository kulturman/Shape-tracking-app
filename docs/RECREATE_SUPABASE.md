# Recréer le projet Supabase

Guide pas à pas pour reconstruire le backend Supabase de cette app après une
suppression (ou pour repartir de zéro). Comptez ~15 minutes.

> **Pourquoi le projet a disparu ?** Les projets Supabase du plan gratuit sont
> mis en **pause** après ~1 semaine d'inactivité, puis **supprimés** s'ils ne
> sont pas réactivés. Ce n'est pas une perte de données arbitraire. La parade
> est en fin de doc (section « Éviter que ça se reproduise »).

Tout le backend tient dans un seul fichier : [`supabase/schema.sql`](../supabase/schema.sql).
Le recréer, c'est essentiellement le coller dans le SQL Editor.

---

## Ce que l'app attend du backend

L'app est **entièrement isolée de Supabase** dans `src/store/` et
`src/lib/supabase.ts` — aucun composant n'appelle Supabase directement. Elle a
besoin de trois briques :

| Brique | Détail | Fichier concerné |
|---|---|---|
| **Auth** | Magic link (email OTP) **+** Google OAuth | `src/store/auth.ts` |
| **Postgres + RLS** | 6 tables, chacune protégée par `auth.uid()` | `src/store/*.ts` |
| **Storage** | bucket privé `photos`, fichiers sous `{user_id}/{date}/{angle}.jpg` | `src/store/photos.ts` |

---

## Étape 1 — Créer le projet

1. Va sur [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**.
2. Choisis une **région proche** (ex. `West EU (Ireland)`) — ça réduit la latence.
3. Note le **mot de passe de la base** (Database Password) dans ton gestionnaire
   de mots de passe. Il te servira pour `pg_dump` / les backups.
4. Attends que le projet finisse de provisionner (~2 min).

---

## Étape 2 — Appliquer le schéma

1. Dans le projet : **SQL Editor** → **New query**.
2. Ouvre [`supabase/schema.sql`](../supabase/schema.sql), copie **tout** le contenu,
   colle-le dans l'éditeur.
3. Clique **Run**.

Le script est **idempotent** (`create table if not exists`, `drop policy if
exists` avant chaque `create policy`, etc.) — tu peux le relancer sans risque.

Il crée :
- Les 6 tables : `profiles`, `entries`, `measurements`, `exercises`,
  `workout_sets`, `photos` + leurs index.
- La **Row Level Security** activée sur chaque table, avec des policies qui
  restreignent chaque ligne à son propriétaire (`auth.uid() = user_id`).
- Le **bucket de stockage privé `photos`** et ses policies (chaque user ne lit /
  écrit que dans son dossier `{user_id}/`).

### Vérification rapide

- **Table Editor** : tu dois voir les 6 tables.
- **Authentication → Policies** : chaque table a ses policies (select/insert/update/delete own).
- **Storage** : un bucket `photos` marqué **non public** (Public = off).

---

## Étape 3 — Configurer l'authentification

L'app utilise **deux** méthodes de connexion. Les deux doivent marcher.

### 3a. URLs de redirection (obligatoire pour les deux méthodes)

**Authentication → URL Configuration** :

- **Site URL** : ton URL de prod (ex. `https://mon-app.vercel.app`).
  En dev pur, mets `http://localhost:5173`.
- **Redirect URLs** — ajoute **les deux** lignes suivantes (l'app redirige vers
  `/auth/callback`, voir `src/store/auth.ts` → `redirectTo`) :

  ```
  http://localhost:5173/auth/callback
  https://mon-app.vercel.app/auth/callback
  ```

> ⚠️ Si l'URL de callback n'est pas dans cette liste, la connexion échoue
> silencieusement (redirection refusée par Supabase).

### 3b. Magic link (email OTP) — activé par défaut

**Authentication → Providers → Email** : laisse **Email** activé.
Aucune config supplémentaire nécessaire pour le dev.

> En dev, le plan gratuit envoie de vrais emails mais avec un débit limité. Pour
> tester sans email, tu peux créer un utilisateur manuellement dans
> **Authentication → Users → Add user** (avec mot de passe), mais l'app est
> conçue pour le magic link — le plus simple reste de recevoir le lien par mail.

### 3c. Google OAuth

**Authentication → Providers → Google** → active-le. Il te faut un **Client ID**
et un **Client Secret** Google :

1. [Google Cloud Console](https://console.cloud.google.com/) → **APIs &
   Services → Credentials → Create Credentials → OAuth client ID**.
2. Type : **Web application**.
3. **Authorized redirect URIs** : colle l'URL de callback **Supabase** affichée
   dans le provider Google de Supabase. Elle a cette forme :

   ```
   https://<ref-projet>.supabase.co/auth/v1/callback
   ```

   > C'est bien l'URL **Supabase** ici (pas ton app). Supabase reçoit le retour
   > Google, puis redirige vers `/auth/callback` de ton app.

4. Copie le **Client ID** et le **Client Secret** dans la page Google de Supabase → **Save**.

---

## Étape 4 — Brancher l'app

1. **Project Settings → API** (ou **Data API**), récupère :
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon / public key** → `VITE_SUPABASE_ANON_KEY`

   > Prends bien la clé **anon / public**, jamais la `service_role` (elle
   > contourne la RLS et ne doit jamais atterrir dans le frontend).

2. Mets à jour `.env.local` à la racine :

   ```bash
   VITE_SUPABASE_URL=https://<ref-projet>.supabase.co
   VITE_SUPABASE_ANON_KEY=<ta-anon-key>
   ```

3. Relance le serveur (Vite ne recharge pas les env vars à chaud) :

   ```bash
   npm run dev
   ```

4. **En prod (Vercel)** : reporte ces deux variables dans
   **Project Settings → Environment Variables**, puis redéploie.

---

## Étape 5 — Tester de bout en bout

1. `npm run dev` → ouvre `http://localhost:5173`.
2. **Login** : connecte-toi (magic link *ou* Google).
3. Après connexion, l'app t'envoie sur **`/onboarding`** (profil vide, normal sur
   une base neuve) → remplis le profil.
4. Vérifie chaque zone qui écrit en base :
   - **Home** : saisir un poids / humeur / énergie du jour → réapparaît après reload.
   - **Measurements** : ajouter une mensuration.
   - **Workouts** : créer un exercice + un set.
   - **Photos** : uploader une photo (teste le bucket `photos` + les policies storage).
5. Côté Supabase, **Table Editor** : les lignes apparaissent bien avec ton `user_id`.

Si tout ça passe, le backend est opérationnel.

---

## Dépannage

| Symptôme | Cause probable | Fix |
|---|---|---|
| `Missing Supabase env vars` au démarrage | `.env.local` absent ou mal rempli | Vérifie les deux `VITE_*`, relance `npm run dev` |
| Connexion Google tourne puis revient sur `/login` | Redirect URL manquante | Ajoute `.../auth/callback` dans **URL Configuration** (Étape 3a) |
| Redirect Google → erreur `redirect_uri_mismatch` | URI Google mal renseignée | Dans Google Cloud, l'URI doit être `https://<ref>.supabase.co/auth/v1/callback` (Étape 3c) |
| Les données ne s'affichent pas / erreur 401-403 | RLS active mais requête non authentifiée, ou schéma non appliqué | Reste connecté ; vérifie que `schema.sql` a bien tourné (policies présentes) |
| Upload de photo échoue | Bucket `photos` absent ou policies storage manquantes | Relance `schema.sql` (il recrée bucket + policies) |
| Requête renvoie 0 ligne alors qu'il y a des données | Tu regardes avec un autre `user_id` | La RLS filtre par utilisateur ; connecte-toi avec le bon compte |

---

## Éviter que ça se reproduise

Le plan gratuit met en pause après inactivité. Deux protections :

### 1. Backups réguliers (recommandé)

Installe la CLI Supabase puis exporte un dump complet :

```bash
# une fois
npm install -g supabase
supabase login

# à chaque backup (remplace <ref> par la ref de ton projet)
supabase db dump --project-ref <ref> -f backups/dump-$(date +%F).sql
```

Garde ces `.sql` hors du repo si tu ne veux pas commiter tes données (ajoute
`backups/` à `.gitignore`). Un dump se restaure en le collant dans le SQL Editor,
comme le schéma.

> Le `schema.sql` recrée la **structure**. Un `db dump` sauvegarde aussi tes
> **données**. Les deux sont complémentaires.

### 2. Garder le projet actif

- Connecte-toi à l'app (ou au dashboard) au moins une fois par semaine, **ou**
- Passe au plan payant (Pro) si l'app devient importante — plus de mise en pause.

### 3. Alternative : auto-hébergement

Si tu veux le contrôle total sans changer une ligne de code, Supabase
s'auto-héberge via Docker (`supabase start` en local, ou une VM). Même API, même
`schema.sql`, zéro migration côté app. À envisager plus tard seulement.
