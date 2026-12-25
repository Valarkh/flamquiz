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

INSERT OR IGNORE INTO quizzes (id, profile_id, payload, created_at, updated_at) VALUES
  ('q-historique-001', 'profile-alice', '{"id":"q-historique-001","title":"Quiz historique fictif","subject":"Maths","level":"debutant","questions":[{"q":"Combien font 2 + 2 ?","choices":["3","4","5"],"answer":1,"why":"2 + 2 = 4.","tip":"Compte sur tes doigts."},{"q":"Quelle est la capitale de la France ?","choices":["Paris","Lyon"],"answer":0,"why":"Paris est la capitale de la France."}],"best":2,"chapitre":"fixtures","bonus":false,"train":false,"rev":false,"day":"2024-01-01"}', '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z'),
  ('q-bob-001', 'profile-bob', '{"id":"q-bob-001","title":"Quiz Bob fictif","subject":"Sciences","questions":[{"q":"Quelle planète est la Terre ?","choices":["Une planète","Une étoile"],"answer":0,"why":"La Terre est une planète."}],"best":null}', '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z');

INSERT OR IGNORE INTO progress (profile_id, payload, updated_at) VALUES
  ('profile-alice', '{"total":4,"flame":1,"badges":["first"],"log":[{"t":"2024-01-01T00:00:00.000Z","s":2,"ok":true,"n":2,"u":"q-historique-001","p":"legacy-profile"}]}', '2024-01-01T00:00:00.000Z');

INSERT OR IGNORE INTO rewards (profile_id, reward_key, payload, updated_at) VALUES
  ('profile-alice', 'first', '{"name":"Premier quiz fictif","unlocked":true}', '2024-01-01T00:00:00.000Z');

INSERT OR IGNORE INTO results (id, profile_id, quiz_id, payload, idempotency_key, created_at) VALUES
  ('r-historique-001', 'profile-alice', 'q-historique-001', '{"t":"2024-01-01T00:00:00.000Z","s":2,"ok":true,"n":2,"u":"q-historique-001","p":"legacy-profile"}', 'seed-result-001', '2024-01-01T00:00:00.000Z');
