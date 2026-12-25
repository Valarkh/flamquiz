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

INSERT OR IGNORE INTO quizzes (id, profile_id, payload, created_at, updated_at) VALUES
  ('etoiles', 'profile-alice', '{"id":"etoiles","total":4,"day":"","week":"","month":"","log":[{"t":1704067200000,"s":2,"ok":2,"n":2,"u":0,"c":"6e","p":"legacy-profile","ti":"Quiz historique fictif","i":"q-historique-001","m":"Maths"}],"bestCombo":2,"rev":0,"news":false,"tips":[],"tipDay":"","level":"6e","name":"Alice fictive","serieVue":0,"flame":{"n":1,"last":0,"lost":0},"badges":["first"],"done":{},"seen":{},"avatar":"🙂","color":"","lastQuiz":"q-historique-001","unknownFutureField":"conserver"}', '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z'),
  ('etoiles', 'profile-bob', '{"id":"etoiles","total":1,"day":"","week":"","month":"","log":[{"t":1704067200000,"s":1,"ok":1,"n":1,"u":0,"c":"6e","p":"profile-bob","ti":"Quiz Bob fictif","i":"q-bob-001","m":"Sciences"}],"bestCombo":1,"rev":0,"news":false,"tips":[],"tipDay":"","level":"6e","name":"Bob fictif","serieVue":0,"flame":{"n":1,"last":0,"lost":0},"badges":[],"done":{},"seen":{},"avatar":"🙂","color":"","lastQuiz":"q-bob-001"}', '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z');

UPDATE quotas SET quota_limit = 20 WHERE profile_id IN ('profile-alice', 'profile-bob');
INSERT OR IGNORE INTO v4_profiles (profile_id, pseudonym, avatar, class_name, legacy_profile_id, created_at, updated_at) VALUES
  ('profile-alice', 'Alice', '🦊', '6e', 'profile-alice', '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z'),
  ('profile-bob', 'Bob', '🐼', 'Seconde', NULL, '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z'),
  ('profile-charlie', 'Charlie', '🐨', '6e', NULL, '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z'),
  ('profile-admin', 'Admin', '🛡️', 'admin', NULL, '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z');
INSERT OR IGNORE INTO v4_profile_security (profile_id, algorithm, iterations, salt, password_hash, created_at, updated_at) VALUES ('profile-alice', 'pbkdf2-sha256', 100000, '381a6ea49a0bcf6a0be2f4209d22a58c', 'de5137ea34224712a2b43c7aed4c40ee47a5026e3510a8227d4e9b8e96df1339', '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z');
INSERT OR IGNORE INTO v4_profile_security (profile_id, algorithm, iterations, salt, password_hash, created_at, updated_at) VALUES ('profile-bob', 'pbkdf2-sha256', 100000, '1cd1697f8d40eadcea9725e67878eefe', 'db09949c66db4e9a3ffeb74a3f91e5162a98ebe9dc1e044b7f84137ee5923e8b', '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z');
INSERT OR IGNORE INTO v4_profile_security (profile_id, algorithm, iterations, salt, password_hash, created_at, updated_at) VALUES ('profile-charlie', 'pbkdf2-sha256', 100000, 'f2364fa358c6e7b9025f58235d38bb6f', 'd066f3fb8c70ea0d3a76f6ea25945c42ffd4c95bebfc4580b045b80cfccbcf48', '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z');
INSERT OR IGNORE INTO v4_profile_security (profile_id, algorithm, iterations, salt, password_hash, created_at, updated_at) VALUES ('profile-admin', 'pbkdf2-sha256', 100000, 'ff768a5fdf57c100057e7ab34f9c93bc', '2e9cf36a2c2aa607d4f5f4cec7fd52a44cb7318a22b49a554a3d61a38928b5d8', '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z');

INSERT OR IGNORE INTO v5_adults (id, login, display_name, email, created_at, updated_at) VALUES
  ('adult-parent', 'parent', 'Parent fictif', NULL, '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z'),
  ('adult-other', 'other', 'Autre parent fictif', NULL, '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z');
INSERT OR IGNORE INTO v5_adult_security (adult_id, algorithm, iterations, salt, password_hash, created_at, updated_at) VALUES
  ('adult-parent', 'pbkdf2-sha256', 100000, '00112233445566778899aabbccddeeff', '007ff6a84cfa561a137316a8081b5059943a004c4962e7fddd23a7eee0cbc000', '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z'),
  ('adult-other', 'pbkdf2-sha256', 100000, 'ffeeddccbbaa99887766554433221100', '9ee66559428cb640bc1c495040e857de83a621d024469554ab958226e4420b58', '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z');
INSERT OR IGNORE INTO v5_families (id, name, owner_adult_id, created_at, updated_at) VALUES
  ('family-main', 'Famille fictive', 'adult-parent', '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z'),
  ('family-other', 'Autre famille fictive', 'adult-other', '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z');
INSERT OR IGNORE INTO v5_family_members (family_id, profile_id, created_at) VALUES
  ('family-main', 'profile-alice', '2024-01-01T00:00:00.000Z'),
  ('family-main', 'profile-bob', '2024-01-01T00:00:00.000Z'),
  ('family-other', 'profile-charlie', '2024-01-01T00:00:00.000Z');
