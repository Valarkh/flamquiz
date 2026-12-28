-- Preserve display metadata needed to reconstruct the historical progress log from server attempts.
alter table flamquiz.quiz_versions
  add column if not exists title text,
  add column if not exists subject text,
  add column if not exists level text,
  add column if not exists quiz_type text not null default 'photo';
