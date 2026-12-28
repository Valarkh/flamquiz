-- M159 runtime document persistence.
-- Scoped per family/profile and guarded by per-document compare-and-swap.
create table if not exists flamquiz.profile_documents (
  family_id uuid not null,
  profile_id uuid not null,
  document_id text not null check (length(document_id) between 1 and 128),
  revision bigint not null check (revision between 1 and 9007199254740991),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  payload_hash text not null check (payload_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (family_id, profile_id, document_id),
  foreign key (family_id, profile_id)
    references flamquiz.profiles(family_id, profile_id) on delete cascade
);
create index if not exists profile_documents_scope_updated_idx
  on flamquiz.profile_documents(family_id, profile_id, updated_at desc);
alter table flamquiz.profile_documents enable row level security;
revoke all on flamquiz.profile_documents from public, anon, authenticated;
