-- M181 — autoriser le niveau 5e dans les profils.
-- Le niveau 5e entre en application à la rentrée 2026-2027 ; le contrôle SQL
-- doit rester aligné sur PROFILE_LEVELS côté API (6e, 5e, Seconde).
alter table flamquiz.profiles
  drop constraint if exists profiles_level_check;

alter table flamquiz.profiles
  add constraint profiles_level_check
  check (level in ('6e', '5e', 'Seconde'));
