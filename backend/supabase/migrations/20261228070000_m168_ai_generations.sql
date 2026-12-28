-- M168 — Registre durable des générations IA (idempotence, récupération, quotas).
-- Minimisation stricte : aucun prompt, aucune image, aucune data URL, aucune réponse brute
-- fournisseur dans ce registre. Uniquement : identifiants, empreinte SHA-256, états canoniques,
-- horodatages, référence du quiz publié, compteurs techniques (tokens) et débit de quota.
-- Machine à états canonique (document M168 transversaux) :
--   accepted -> running -> completed | unusable_source | failed_retryable | failed_final
--   running/accepted orphelins (crash) -> outcome_unknown (réconciliation, jamais de relance aveugle)

create table if not exists flamquiz.ai_generations (
  family_id uuid not null,
  profile_id uuid not null,
  generation_id text not null check (generation_id ~ '^[A-Za-z0-9._:-]{1,128}$'),
  request_hash text not null check (request_hash ~ '^[a-f0-9]{64}$'),
  hash_version integer not null default 1,
  status text not null check (status in (
    'accepted', 'running', 'completed', 'unusable_source',
    'failed_retryable', 'failed_final', 'outcome_unknown'
  )),
  quiz_id text,
  quiz_version text,
  document_id text,
  document_revision bigint,
  provider_code text,
  retryable boolean not null default false,
  retry_after_seconds integer,
  quota_debited boolean not null default false,
  input_tokens integer,
  output_tokens integer,
  image_count integer,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  primary key (family_id, profile_id, generation_id),
  foreign key (family_id, profile_id)
    references flamquiz.profiles(family_id, profile_id) on delete cascade
);

create index if not exists ai_generations_profile_status
  on flamquiz.ai_generations (family_id, profile_id, status);

-- Compteurs de quota pédagogique par profil et par période (mécanisme serveur).
-- La VALEUR de la limite est une décision produit : elle est lue depuis la configuration
-- (AI_QUOTA_LIMIT) et n'est jamais codée en dur dans ce schéma. Sans configuration, les
-- compteurs sont tenus mais aucun blocage n'est appliqué (comportement antérieur préservé).
create table if not exists flamquiz.profile_ai_usage (
  family_id uuid not null,
  profile_id uuid not null,
  period_key text not null,
  debited_units integer not null default 0 check (debited_units >= 0),
  reserved_units integer not null default 0 check (reserved_units >= 0),
  updated_at timestamptz not null default now(),
  primary key (family_id, profile_id, period_key),
  foreign key (family_id, profile_id)
    references flamquiz.profiles(family_id, profile_id) on delete cascade
);

alter table flamquiz.ai_generations enable row level security;
alter table flamquiz.profile_ai_usage enable row level security;
