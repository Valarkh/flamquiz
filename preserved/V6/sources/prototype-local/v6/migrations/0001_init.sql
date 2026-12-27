CREATE TABLE profiles (
  id TEXT PRIMARY KEY,
  login TEXT NOT NULL UNIQUE,
  pin_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  is_admin INTEGER NOT NULL DEFAULT 0 CHECK (is_admin IN (0, 1)),
  created_at TEXT NOT NULL
);

CREATE TABLE sessions (
  token TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX sessions_profile_idx ON sessions(profile_id);

CREATE TABLE quizzes (
  id TEXT NOT NULL,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(profile_id, id)
);

CREATE INDEX quizzes_profile_idx ON quizzes(profile_id);
CREATE INDEX quizzes_id_idx ON quizzes(id);
CREATE UNIQUE INDEX quizzes_quiz_id_unique ON quizzes(id)
  WHERE json_extract(payload, '$.questions') IS NOT NULL;

CREATE TABLE document_operations (
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  operation_key TEXT NOT NULL,
  document_id TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  response TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(profile_id, operation_key)
);

CREATE INDEX document_operations_document_idx ON document_operations(profile_id, document_id);

CREATE TABLE results (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  quiz_id TEXT,
  payload TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(profile_id, idempotency_key)
);

CREATE INDEX results_profile_idx ON results(profile_id);

CREATE TABLE progress (
  profile_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE rewards (
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reward_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(profile_id, reward_key)
);

CREATE TABLE quotas (
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  period TEXT NOT NULL,
  quota_limit INTEGER NOT NULL CHECK (quota_limit >= 0),
  used INTEGER NOT NULL DEFAULT 0 CHECK (used >= 0),
  reserved INTEGER NOT NULL DEFAULT 0 CHECK (reserved >= 0),
  updated_at TEXT NOT NULL,
  PRIMARY KEY(profile_id, period)
);

CREATE TABLE quota_reservations (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  period TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('reserved', 'consumed', 'released')),
  created_at TEXT NOT NULL
);

CREATE INDEX quota_reservations_profile_idx ON quota_reservations(profile_id);

CREATE TABLE generation_requests (
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('reserved', 'completed', 'failed')),
  quiz_id TEXT,
  response TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(profile_id, idempotency_key)
);

CREATE TABLE events (
  id TEXT PRIMARY KEY,
  profile_id TEXT,
  type TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX events_profile_idx ON events(profile_id);

CREATE TABLE v3_state (
  profile_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1,
  initialization_id TEXT NOT NULL,
  progress_payload TEXT NOT NULL,
  has_log INTEGER NOT NULL CHECK (has_log IN (0, 1)),
  has_badges INTEGER NOT NULL CHECK (has_badges IN (0, 1)),
  legacy_payload TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE v3_results (
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  payload TEXT NOT NULL,
  quiz_id TEXT,
  PRIMARY KEY(profile_id, position)
);

CREATE INDEX v3_results_profile_idx ON v3_results(profile_id, position);

CREATE TABLE v3_rewards (
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  payload TEXT NOT NULL,
  PRIMARY KEY(profile_id, position)
);

CREATE INDEX v3_rewards_profile_idx ON v3_rewards(profile_id, position);

CREATE TABLE v4_profiles (
  profile_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  pseudonym TEXT NOT NULL,
  avatar TEXT NOT NULL,
  class_name TEXT NOT NULL,
  legacy_profile_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX v4_profiles_pseudonym_unique ON v4_profiles(pseudonym COLLATE NOCASE);

CREATE TABLE v4_profile_security (
  profile_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  algorithm TEXT NOT NULL,
  iterations INTEGER NOT NULL CHECK (iterations > 0),
  salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE v4_login_attempts (
  pseudonym TEXT PRIMARY KEY COLLATE NOCASE,
  failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  locked_until TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE v5_adults (
  id TEXT PRIMARY KEY,
  login TEXT NOT NULL UNIQUE COLLATE NOCASE,
  display_name TEXT NOT NULL,
  email TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE v5_adult_security (
  adult_id TEXT PRIMARY KEY REFERENCES v5_adults(id) ON DELETE CASCADE,
  algorithm TEXT NOT NULL,
  iterations INTEGER NOT NULL CHECK (iterations > 0),
  salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE v5_adult_sessions (
  token TEXT PRIMARY KEY,
  adult_id TEXT NOT NULL REFERENCES v5_adults(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX v5_adult_sessions_adult_idx ON v5_adult_sessions(adult_id);

CREATE TABLE v5_adult_attempts (
  login TEXT PRIMARY KEY COLLATE NOCASE,
  failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  locked_until TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE v5_families (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  owner_adult_id TEXT NOT NULL REFERENCES v5_adults(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX v5_families_owner_idx ON v5_families(owner_adult_id);

CREATE TABLE v5_family_members (
  family_id TEXT NOT NULL REFERENCES v5_families(id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY(family_id, profile_id),
  UNIQUE(profile_id)
);

CREATE INDEX v5_family_members_profile_idx ON v5_family_members(profile_id);

CREATE TABLE v5_recovery_operations (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES v5_families(id) ON DELETE CASCADE,
  adult_id TEXT NOT NULL REFERENCES v5_adults(id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  operation_key TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  generated_secret INTEGER NOT NULL CHECK (generated_secret IN (0, 1)),
  status TEXT NOT NULL CHECK (status IN ('completed')),
  created_at TEXT NOT NULL,
  completed_at TEXT NOT NULL,
  UNIQUE(adult_id, operation_key)
);

CREATE INDEX v5_recovery_operations_profile_idx ON v5_recovery_operations(profile_id);

CREATE TABLE v6_devices (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  family_id TEXT NOT NULL REFERENCES v5_families(id) ON DELETE CASCADE,
  device_key TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'revoked')),
  created_at TEXT NOT NULL,
  revoked_at TEXT,
  last_seen_at TEXT,
  UNIQUE(profile_id, device_key)
);

CREATE INDEX v6_devices_profile_idx ON v6_devices(profile_id, status);

CREATE TABLE v6_profile_state (
  profile_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL DEFAULT 0,
  profile_revision INTEGER NOT NULL DEFAULT 0,
  stars_revision INTEGER NOT NULL DEFAULT 0,
  profile_payload TEXT NOT NULL,
  stars_payload TEXT NOT NULL,
  stars_total REAL NOT NULL,
  has_log INTEGER NOT NULL DEFAULT 1 CHECK (has_log IN (0, 1)),
  has_badges INTEGER NOT NULL DEFAULT 1 CHECK (has_badges IN (0, 1)),
  initialized_at TEXT NOT NULL
);

CREATE TABLE v6_quiz_state (
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  quiz_id TEXT NOT NULL,
  revision INTEGER NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY(profile_id, quiz_id)
);

CREATE TABLE v6_operations (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  family_id TEXT NOT NULL REFERENCES v5_families(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL REFERENCES v6_devices(id) ON DELETE CASCADE,
  operation_key TEXT NOT NULL,
  kind TEXT NOT NULL,
  target_id TEXT NOT NULL,
  base_revision INTEGER NOT NULL,
  payload TEXT NOT NULL,
  base_payload TEXT,
  request_hash TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('applied', 'conflict', 'rejected')),
  revision INTEGER,
  response TEXT NOT NULL,
  device_created_at TEXT,
  created_at TEXT NOT NULL,
  applied_at TEXT,
  UNIQUE(profile_id, device_id, operation_key)
);

CREATE INDEX v6_operations_profile_idx ON v6_operations(profile_id, revision, created_at);
CREATE INDEX v6_operations_device_idx ON v6_operations(profile_id, device_id, created_at);

CREATE TABLE v6_star_events (
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  event_key TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('log', 'badge')),
  position INTEGER NOT NULL,
  revision INTEGER NOT NULL,
  operation_id TEXT,
  payload TEXT NOT NULL,
  counted INTEGER NOT NULL DEFAULT 0 CHECK (counted IN (0, 1)),
  PRIMARY KEY(profile_id, event_key)
);

CREATE INDEX v6_star_events_profile_idx ON v6_star_events(profile_id, kind, revision, position);

CREATE TABLE v6_conflicts (
  id TEXT PRIMARY KEY,
  operation_id TEXT NOT NULL,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  base_payload TEXT,
  operation_payload TEXT NOT NULL,
  current_payload TEXT,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX v6_conflicts_profile_idx ON v6_conflicts(profile_id, created_at);
