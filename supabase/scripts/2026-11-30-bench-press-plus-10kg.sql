-- =============================================================
-- One-off data fix — 2026-11-30
-- Développé couché : la barre pèse 20 kg et non 10 kg, donc +10 kg
-- sur toutes les séries existantes de l'exercice.
--
-- ⚠️ NON IDEMPOTENT : à exécuter UNE SEULE FOIS dans le SQL Editor
-- (relancer le script ajouterait +10 kg de plus, et la création de la
-- table de sauvegarde échouerait de toute façon).
--
-- Vérifier avant de commit : nb_lignes_avant = nb_lignes_apres
-- et max_apres = max_avant + 10. Sinon, remplacer `commit;` par `rollback;`.
--
-- Une fois validé dans l'app :
--   drop table public.workout_sets_backup_bench;
-- =============================================================

begin;

create table public.workout_sets_backup_bench as
select * from public.workout_sets
where exercise_id = '17df6ea5-7aa0-434d-ab66-7d95b8daaa83';

update public.workout_sets
set max_load_kg = max_load_kg + 10
where exercise_id = '17df6ea5-7aa0-434d-ab66-7d95b8daaa83';

-- vérification : compare avec la sauvegarde
select
  (select count(*) from public.workout_sets_backup_bench)          as nb_lignes_avant,
  count(*)                                                         as nb_lignes_apres,
  (select max(max_load_kg) from public.workout_sets_backup_bench)  as max_avant,
  max(max_load_kg)                                                 as max_apres
from public.workout_sets
where exercise_id = '17df6ea5-7aa0-434d-ab66-7d95b8daaa83';

commit;
