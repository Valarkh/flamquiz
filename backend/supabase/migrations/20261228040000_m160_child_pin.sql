-- M160 — credentials PIN enfant (DEC-030/DEC-031/DEC-032).
-- Révision monotone portée par l'agrégat profil (DEC-035).
-- Aucun PIN brut n'est stocké : uniquement des dérivés scrypt salés.
-- Le vérificateur serveur (sel + pepper) est distinct du matériel local appareil.

create table if not exists flamquiz.profile_pin_credentials (
  family_id uuid not null,
  profile_id uuid not null,
  pin_enabled boolean not null default false,
  verifier_salt text,
  verifier_hash text,
  verifier_version integer not null default 1,
  pin_revision bigint not null default 0 check (pin_revision between 0 and 9007199254740991),
  failed_attempts integer not null default 0 check (failed_attempts >= 0),
  locked_until timestamptz,
  updated_at timestamptz not null default now(),
  primary key (family_id, profile_id),
  foreign key (family_id, profile_id)
    references flamquiz.profiles(family_id, profile_id) on delete cascade,
  check (
    (pin_enabled = false and verifier_salt is null and verifier_hash is null)
    or (pin_enabled = true and verifier_salt is not null and verifier_hash is not null)
  )
);

create table if not exists flamquiz.profile_pin_devices (
  family_id uuid not null,
  profile_id uuid not null,
  device_id uuid not null,
  device_salt text not null,
  verifier_hash text not null,
  credential_version integer not null default 1,
  pin_revision bigint not null check (pin_revision between 0 and 9007199254740991),
  updated_at timestamptz not null default now(),
  primary key (family_id, profile_id, device_id),
  foreign key (family_id, profile_id)
    references flamquiz.profiles(family_id, profile_id) on delete cascade
);

alter table flamquiz.profile_pin_credentials enable row level security;
alter table flamquiz.profile_pin_devices enable row level security;
revoke all on flamquiz.profile_pin_credentials from public, anon, authenticated;
revoke all on flamquiz.profile_pin_devices from public, anon, authenticated;
