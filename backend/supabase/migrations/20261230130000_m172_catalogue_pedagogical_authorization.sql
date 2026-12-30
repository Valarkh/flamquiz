create table if not exists flamquiz.catalogue_quiz_authorizations (
  family_id uuid not null,
  profile_id uuid not null,
  quiz_id text not null check (length(quiz_id) between 1 and 128),
  quiz_version text not null check (length(quiz_version) between 1 and 128),
  source_quiz_id text not null check (length(source_quiz_id) between 1 and 128),
  source_quiz_version text not null check (length(source_quiz_version) between 1 and 128),
  lesson_id text not null check (length(lesson_id) between 1 and 128),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  payload_hash text not null check (payload_hash ~ '^[a-f0-9]{64}$'),
  question_map jsonb not null check (jsonb_typeof(question_map) = 'array'),
  registrar_id text not null check (length(registrar_id) between 1 and 128),
  status text not null default 'active' check (status in ('active', 'revoked')),
  revoked_at timestamptz,
  revoked_by text check (revoked_by is null or length(revoked_by) between 1 and 128),
  revocation_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (family_id, profile_id, quiz_id, quiz_version),
  foreign key (family_id, profile_id, quiz_id, quiz_version)
    references flamquiz.quiz_versions(family_id, profile_id, quiz_id, quiz_version) on delete cascade,
  foreign key (family_id, profile_id, source_quiz_id, source_quiz_version)
    references flamquiz.quiz_versions(family_id, profile_id, quiz_id, quiz_version),
  foreign key (family_id, profile_id)
    references flamquiz.profiles(family_id, profile_id) on delete cascade,
  check (
    (status = 'active' and revoked_at is null and revoked_by is null and revocation_reason is null)
    or (status = 'revoked' and revoked_at is not null and revoked_by is not null)
  )
);

create index if not exists catalogue_quiz_authorizations_scope_status
  on flamquiz.catalogue_quiz_authorizations(family_id, profile_id, status);

create table if not exists flamquiz.catalogue_question_validations (
  validation_id bigint generated always as identity primary key,
  family_id uuid not null,
  profile_id uuid not null,
  quiz_id text not null,
  quiz_version text not null,
  question_id text check (question_id is null or length(question_id) between 1 and 128),
  source_question_id text not null check (length(source_question_id) between 1 and 128),
  question_hash text not null check (question_hash ~ '^[a-f0-9]{64}$'),
  status text not null check (status in ('pending', 'approved', 'revoked')),
  validation_method text check (validation_method is null or validation_method in ('human', 'automated')),
  validator_id text check (validator_id is null or length(validator_id) between 1 and 128),
  evidence jsonb not null default '{}'::jsonb check (jsonb_typeof(evidence) = 'object'),
  approved_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  reason text,
  created_at timestamptz not null default now(),
  foreign key (family_id, profile_id, quiz_id, quiz_version)
    references flamquiz.catalogue_quiz_authorizations(family_id, profile_id, quiz_id, quiz_version) on delete cascade,
  check (
    (status = 'pending' and approved_at is null and revoked_at is null)
    or (status = 'approved' and question_id is not null and approved_at is not null and revoked_at is null
      and validation_method is not null and validator_id is not null)
    or (status = 'revoked' and revoked_at is not null and validator_id is not null)
  )
);

create index if not exists catalogue_question_validations_latest
  on flamquiz.catalogue_question_validations(
    family_id, profile_id, quiz_id, quiz_version, question_id, source_question_id, validation_id desc
  );

create or replace function flamquiz.reject_catalogue_authorization_content_mutation()
returns trigger
language plpgsql
as $$
begin
  if TG_OP = 'DELETE' then
    raise exception 'catalogue authorization content is immutable';
  end if;
  if new.family_id is distinct from old.family_id
    or new.profile_id is distinct from old.profile_id
    or new.quiz_id is distinct from old.quiz_id
    or new.quiz_version is distinct from old.quiz_version
    or new.source_quiz_id is distinct from old.source_quiz_id
    or new.source_quiz_version is distinct from old.source_quiz_version
    or new.lesson_id is distinct from old.lesson_id
    or new.payload is distinct from old.payload
    or new.payload_hash is distinct from old.payload_hash
    or new.question_map is distinct from old.question_map
    or new.registrar_id is distinct from old.registrar_id
    or new.created_at is distinct from old.created_at then
    raise exception 'catalogue authorization content is immutable';
  end if;
  return new;
end;
$$;

create trigger catalogue_quiz_authorizations_content_immutable
before update or delete on flamquiz.catalogue_quiz_authorizations
for each row execute function flamquiz.reject_catalogue_authorization_content_mutation();

create trigger catalogue_quiz_authorizations_touch_updated_at
before update on flamquiz.catalogue_quiz_authorizations
for each row execute function flamquiz.touch_updated_at();

create trigger catalogue_question_validations_immutable
before update or delete on flamquiz.catalogue_question_validations
for each row execute function flamquiz.reject_immutable_mutation();

alter table flamquiz.catalogue_quiz_authorizations enable row level security;
alter table flamquiz.catalogue_question_validations enable row level security;
revoke all on flamquiz.catalogue_quiz_authorizations from public, anon, authenticated;
revoke all on flamquiz.catalogue_question_validations from public, anon, authenticated;
