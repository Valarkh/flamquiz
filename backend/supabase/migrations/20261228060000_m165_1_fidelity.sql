-- M165.1 — fidélité historique et certification de la progression (arbitrages owner validés).
-- 1) Niveau courant du profil, enregistré et contrôlé côté serveur (liste blanche applicative).
--    Les compteurs de badges/progression portent uniquement sur ce niveau ; l'historique des
--    anciens niveaux est conservé (history/rewardEvents inchangés).
-- 2) Badges acquis de manière permanente : l'acquisition est un fait serveur persistant,
--    inscrit dans la même transaction que la complétion qui le rend éligible. Une remise à
--    zéro de progression ne retire jamais un badge acquis, et aucun badge n'est attribué
--    rétroactivement sur la seule base du meilleur score de tous les temps.
alter table flamquiz.profiles
  add column if not exists level text not null default '6e'
  check (level in ('6e', 'Seconde'));

create table if not exists flamquiz.profile_badges (
  family_id uuid not null,
  profile_id uuid not null,
  badge_id text not null check (badge_id in (
    'q1','q10','q50','j5','j30','p1','p10','u1','u10','s25','s100',
    'r1','r10','r30','e3','em','ef','ea','ex'
  )),
  attempt_id text,
  acquired_at timestamptz not null default now(),
  primary key (family_id, profile_id, badge_id),
  foreign key (family_id, profile_id)
    references flamquiz.profiles(family_id, profile_id) on delete cascade
);
