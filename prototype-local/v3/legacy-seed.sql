INSERT OR IGNORE INTO profiles (id, login, pin_hash, display_name, is_admin, created_at) VALUES
  ('profile-alice', 'alice', 'a7333a56d4efd15930b44bdd37a17979484591e76d69ad12beb1aad6d2e12976', 'Alice fictive', 0, '2024-01-01T00:00:00.000Z'),
  ('profile-bob', 'bob', '3c663daa9410aa91507c832822e74fda953582d0694c0da6eaf3279de1c3c41e', 'Bob fictif', 0, '2024-01-01T00:00:00.000Z'),
  ('profile-charlie', 'charlie', 'a0aeaece42368f416450a89cf46d8df938d44310c418806c6780cc34ced31c94', 'Charlie fictif', 0, '2024-01-01T00:00:00.000Z'),
  ('profile-admin', 'admin', 'f1cb0d25c2ec23a165ff8e319dd2fdeaf07509535db0499c3943d661a5a74375', 'Admin fictif', 1, '2024-01-01T00:00:00.000Z');

INSERT OR IGNORE INTO quotas (profile_id, period, quota_limit, used, reserved, updated_at) VALUES
  ('profile-alice', 'prototype', 3, 0, 0, '2024-01-01T00:00:00.000Z'),
  ('profile-bob', 'prototype', 3, 0, 0, '2024-01-01T00:00:00.000Z'),
  ('profile-charlie', 'prototype', 3, 0, 0, '2024-01-01T00:00:00.000Z'),
  ('profile-admin', 'prototype', 3, 0, 0, '2024-01-01T00:00:00.000Z');

INSERT OR IGNORE INTO results (id, profile_id, quiz_id, payload, idempotency_key, created_at) VALUES
  ('r-legacy-v3', 'profile-alice', NULL, '{"s":3,"ok":true,"p":"legacy"}', 'legacy-result-v3', '2024-01-01T00:00:00.000Z');

INSERT OR IGNORE INTO progress (profile_id, payload, updated_at) VALUES
  ('profile-alice', '{"total":7,"log":[{"s":3,"ok":true,"p":"legacy"}]}', '2024-01-01T00:00:00.000Z');

INSERT OR IGNORE INTO rewards (profile_id, reward_key, payload, updated_at) VALUES
  ('profile-alice', 'first', '{"name":"Premier badge fictif","unlocked":true}', '2024-01-01T00:00:00.000Z');
