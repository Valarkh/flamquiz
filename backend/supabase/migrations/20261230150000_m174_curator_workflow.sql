alter table flamquiz.catalogue_audit_events
  add column submission_id uuid;

create index catalogue_audit_events_submission
  on flamquiz.catalogue_audit_events(submission_id, audit_id);

create table flamquiz.catalogue_submissions (
  submission_id uuid primary key default gen_random_uuid(),
  contributor_account_id uuid not null references auth.users(id),
  registrar_id text not null references flamquiz.catalogue_registrars(registrar_id),
  lesson_id text not null check (length(lesson_id) between 1 and 128),
  editorial_key text not null check (length(editorial_key) between 1 and 128),
  source_quiz_id text not null check (length(source_quiz_id) between 1 and 128),
  source_quiz_version text not null check (length(source_quiz_version) between 1 and 128),
  source_payload jsonb not null check (jsonb_typeof(source_payload) = 'object'),
  source_technical jsonb not null check (jsonb_typeof(source_technical) = 'object'),
  source_payload_hash text not null check (source_payload_hash ~ '^[a-f0-9]{64}$'),
  rights_basis text not null check (rights_basis in ('original', 'commissioned', 'licensed', 'public-domain')),
  rights_note text not null check (length(btrim(rights_note)) between 1 and 2000),
  rights_confirmed boolean not null check (rights_confirmed = true),
  pedagogical_note text not null check (length(btrim(pedagogical_note)) between 1 and 4000),
  status text not null default 'pending' check (status in ('pending', 'in_review', 'ready', 'published', 'rejected', 'revoked')),
  review_note text,
  published_contribution_id uuid references flamquiz.catalogue_contributions(contribution_id),
  published_quiz_id text check (published_quiz_id is null or length(published_quiz_id) between 1 and 128),
  published_quiz_version text check (published_quiz_version is null or length(published_quiz_version) between 1 and 128),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (published_contribution_id is null and published_quiz_id is null and published_quiz_version is null)
    or (published_contribution_id is not null and published_quiz_id is not null and published_quiz_version is not null)
  )
);

create index catalogue_submissions_status_lesson_created
  on flamquiz.catalogue_submissions(status, lesson_id, created_at desc);
create index catalogue_submissions_contributor
  on flamquiz.catalogue_submissions(contributor_account_id, created_at desc);
create index catalogue_submissions_published_quiz
  on flamquiz.catalogue_submissions(published_quiz_id, published_quiz_version);

create table flamquiz.catalogue_submission_reviews (
  review_id bigint generated always as identity primary key,
  submission_id uuid not null references flamquiz.catalogue_submissions(submission_id) on delete cascade,
  source_question_id text not null check (length(source_question_id) between 1 and 128),
  question_hash text not null check (question_hash ~ '^[a-f0-9]{64}$'),
  status text not null check (status in ('pending', 'approved', 'rejected', 'revoked')),
  validation_method text check (validation_method is null or validation_method in ('human', 'automated')),
  validator_id text references flamquiz.catalogue_registrars(registrar_id),
  evidence jsonb not null default '{}'::jsonb check (jsonb_typeof(evidence) = 'object'),
  pedagogical_note text not null check (length(btrim(pedagogical_note)) between 1 and 4000),
  approved_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  reason text,
  created_at timestamptz not null default now(),
  check (
    (status = 'pending' and validation_method is null and validator_id is null and approved_at is null and revoked_at is null)
    or (status = 'approved' and validation_method is not null and validator_id is not null
      and approved_at is not null and revoked_at is null)
    or (status = 'rejected' and validation_method = 'human' and validator_id is not null
      and approved_at is null and revoked_at is null and reason is not null)
    or (status = 'revoked' and validator_id is not null and revoked_at is not null and reason is not null)
  )
);

create index catalogue_submission_reviews_latest
  on flamquiz.catalogue_submission_reviews(submission_id, source_question_id, review_id desc);
create index catalogue_submission_reviews_validator
  on flamquiz.catalogue_submission_reviews(validator_id, review_id desc);

create or replace function flamquiz.catalogue_submission_workflow_only()
returns trigger
language plpgsql
as $$
begin
  if TG_OP = 'DELETE' then
    raise exception 'catalogue submission content is immutable';
  end if;
  if new.submission_id is distinct from old.submission_id
    or new.contributor_account_id is distinct from old.contributor_account_id
    or new.registrar_id is distinct from old.registrar_id
    or new.lesson_id is distinct from old.lesson_id
    or new.editorial_key is distinct from old.editorial_key
    or new.source_quiz_id is distinct from old.source_quiz_id
    or new.source_quiz_version is distinct from old.source_quiz_version
    or new.source_payload is distinct from old.source_payload
    or new.source_technical is distinct from old.source_technical
    or new.source_payload_hash is distinct from old.source_payload_hash
    or new.rights_basis is distinct from old.rights_basis
    or new.rights_note is distinct from old.rights_note
    or new.rights_confirmed is distinct from old.rights_confirmed
    or new.pedagogical_note is distinct from old.pedagogical_note
    or new.created_at is distinct from old.created_at then
    raise exception 'catalogue submission content is immutable';
  end if;
  if old.published_contribution_id is not null
    and (new.published_contribution_id is distinct from old.published_contribution_id
      or new.published_quiz_id is distinct from old.published_quiz_id
      or new.published_quiz_version is distinct from old.published_quiz_version) then
    raise exception 'published submission identity is immutable';
  end if;
  if old.status = 'revoked' and new.status <> 'revoked' then
    raise exception 'revoked submission is immutable';
  end if;
  return new;
end;
$$;

create trigger catalogue_submissions_workflow_only
before update or delete on flamquiz.catalogue_submissions
for each row execute function flamquiz.catalogue_submission_workflow_only();

create trigger catalogue_submissions_touch_updated_at
before update on flamquiz.catalogue_submissions
for each row execute function flamquiz.touch_updated_at();

create trigger catalogue_submission_reviews_immutable
before update or delete on flamquiz.catalogue_submission_reviews
for each row execute function flamquiz.reject_catalogue_history_mutation();

create or replace function flamquiz.catalogue_registrar_revocation_only()
returns trigger
language plpgsql
as $$
begin
  if TG_OP = 'DELETE' then
    raise exception 'catalogue registrar history is immutable';
  end if;
  if new.registrar_id is distinct from old.registrar_id
    or new.account_id is distinct from old.account_id
    or new.display_name is distinct from old.display_name
    or new.created_by is distinct from old.created_by
    or new.created_at is distinct from old.created_at then
    raise exception 'catalogue registrar identity is immutable';
  end if;
  if new.status = 'revoked' and (new.revoked_at is null or new.revoked_by is null) then
    raise exception 'invalid catalogue registrar revocation';
  end if;
  if new.status = 'active' and (new.revoked_at is not null or new.revoked_by is not null or new.revocation_reason is not null) then
    raise exception 'invalid catalogue registrar activation';
  end if;
  if old.status = 'revoked' and new.status = 'revoked'
    and (new.revoked_at is distinct from old.revoked_at
      or new.revoked_by is distinct from old.revoked_by
      or new.revocation_reason is distinct from old.revocation_reason) then
    raise exception 'catalogue registrar revocation is immutable';
  end if;
  return new;
end;
$$;

alter table flamquiz.catalogue_submissions enable row level security;
alter table flamquiz.catalogue_submission_reviews enable row level security;
revoke all on flamquiz.catalogue_submissions from public, anon, authenticated;
revoke all on flamquiz.catalogue_submission_reviews from public, anon, authenticated;
