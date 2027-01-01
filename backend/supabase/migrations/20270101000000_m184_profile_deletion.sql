create table flamquiz.profile_deletions (
  deletion_id uuid primary key,
  family_id uuid not null references flamquiz.families(family_id) on delete cascade,
  profile_id uuid not null,
  deleted_by uuid not null references auth.users(id) on delete cascade,
  request_hash text not null check (request_hash ~ '^[a-f0-9]{64}$'),
  family_revision bigint not null check (family_revision between 1 and 9007199254740991),
  created_at timestamptz not null default now(),
  unique (family_id, profile_id)
);

create index profile_deletions_family_created
  on flamquiz.profile_deletions(family_id, created_at, profile_id);

alter table flamquiz.profile_deletions enable row level security;
revoke all on flamquiz.profile_deletions from public, anon, authenticated;
