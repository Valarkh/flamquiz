import test from "node:test";
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, webcrypto } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { createApp } from "../../backend/src/app.js";
import { createDatabase } from "../../backend/src/db.js";
import { verifyRevisionResolution } from "../../runtime/src/revision-offline.js";
import { publicRevisionKeyring } from "../../runtime/src/revision-keyring.js";
import {
  envValue, createParent, makeRuntime, PASSWORD
} from "./catalogue-helpers.js";
import {
  M180_QUESTION_VERSION, M180_SOURCE_QUESTION_ID, M180_LESSON_ID,
  createM180ResourcePayload, createM180PersonalSourcePayload
} from "../fixtures/m180/synthetic-quiz.js";

const SUPABASE_URL = envValue("SUPABASE_URL", "API_URL").replace(/\/$/, "");
const SERVICE_KEY = envValue("SUPABASE_SERVICE_ROLE_KEY", "SERVICE_ROLE_KEY", "SECRET_KEY");
const ANON_KEY = envValue("SUPABASE_PUBLISHABLE_KEY", "SUPABASE_ANON_KEY", "ANON_KEY", "PUBLISHABLE_KEY");
const DATABASE_URL = envValue("DATABASE_URL", "DB_URL");
const PEPPER = process.env.PIN_PEPPER || "m181-local-test-pepper-0123456789";
const TTL_MS = 60 * 60 * 1000;
const T0 = new Date("2026-12-31T12:00:00.000Z");
const T1 = new Date("2026-12-31T12:10:00.000Z");
const T2 = new Date("2026-12-31T12:41:00.000Z");
const T3 = new Date("2026-12-31T12:45:00.000Z");

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, "environnement L3 M181 incomplet");
for (const [name, value] of [["SUPABASE_URL", SUPABASE_URL], ["DATABASE_URL", DATABASE_URL]]) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}

function makePair() {
  const pair = generateKeyPairSync("ed25519");
  const privateKey = pair.privateKey.export({ format: "der", type: "pkcs8" }).toString("base64url");
  const publicKey = pair.publicKey.export({ format: "der", type: "spki" }).toString("base64url");
  const keyId = createHash("sha256").update(Buffer.from(publicKey, "base64url")).digest("hex");
  return { privateKey, publicKey, keyId };
}

function entry(pair, status, dates, privateKey = false) {
  return {
    keyId: pair.keyId,
    publicKey: pair.publicKey,
    status,
    activatedAt: dates.activatedAt,
    retiredAt: dates.retiredAt ?? null,
    acceptUntil: dates.acceptUntil ?? null,
    revokedAt: dates.revokedAt ?? null,
    ...(privateKey ? { privateKey: pair.privateKey } : {})
  };
}

function makeServerKeyring(version, active, activatedAt, others = []) {
  return {
    contractVersion: 1,
    keyringVersion: version,
    activeKeyId: active.keyId,
    keys: [entry(active, "active", { activatedAt }, true), ...others]
  };
}

const oldPair = makePair();
const newPair = makePair();
const thirdPair = makePair();
const oldActivatedAt = new Date(T0.getTime() - 60 * 60 * 1000).toISOString();
const v1 = makeServerKeyring(1, oldPair, oldActivatedAt);
const v2 = makeServerKeyring(2, newPair, T1.toISOString(), [
  entry(oldPair, "previous", {
    activatedAt: oldActivatedAt,
    retiredAt: T1.toISOString(),
    acceptUntil: new Date(T1.getTime() + 30 * 60 * 1000).toISOString()
  })
]);
const v3 = makeServerKeyring(3, newPair, T1.toISOString(), [
  entry(oldPair, "retired", {
    activatedAt: oldActivatedAt,
    retiredAt: T1.toISOString(),
    acceptUntil: T1.toISOString()
  })
]);
const v4 = makeServerKeyring(4, thirdPair, T3.toISOString(), [
  entry(oldPair, "retired", {
    activatedAt: oldActivatedAt,
    retiredAt: T1.toISOString(),
    acceptUntil: T1.toISOString()
  }),
  entry(newPair, "revoked", {
    activatedAt: T1.toISOString(),
    retiredAt: T3.toISOString(),
    revokedAt: T3.toISOString()
  })
]);
const publicV1 = publicRevisionKeyring(v1);
const publicV2 = publicRevisionKeyring(v2);
const publicV3 = publicRevisionKeyring(v3);
const publicV4 = publicRevisionKeyring(v4);

let currentTime = T0;
let providerCalls = 0;
const providerTrap = async (url, options) => {
  if (String(url).includes("127.0.0.1:9")) {
    providerCalls += 1;
    throw new Error("AI provider trap M181");
  }
  return await fetch(url, options);
};
const sql = createDatabase(DATABASE_URL);
let app;
let baseUrl;
let port;
let aiBaseline;

function appOptions(keyring) {
  return {
    sql,
    supabaseUrl: SUPABASE_URL,
    serviceRoleKey: SERVICE_KEY,
    pinPepper: PEPPER,
    fetchImpl: providerTrap,
    aiConfig: {
      provider: "openai",
      apiKey: "m181-provider-must-not-be-used",
      model: "m181-provider-must-not-be-used",
      baseUrl: "http://127.0.0.1:9/v1/chat/completions"
    },
    revisionOfflineKeyring: keyring,
    revisionOfflineTtlMs: TTL_MS,
    revisionNow: () => currentTime
  };
}

async function start(options) {
  app = createApp(options);
  await new Promise(resolve => app.server.listen(port ?? 0, "127.0.0.1", resolve));
  port = app.server.address().port;
  baseUrl = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      const response = await fetch(baseUrl + "/health");
      if (response.ok) return;
    } catch {}
    await delay(25);
  }
  throw new Error("M181 backend did not become ready");
}

async function restart(options) {
  await new Promise(resolve => app.server.close(resolve));
  await start(options);
}

test.before(async () => {
  await start(appOptions(v1));
  aiBaseline = await aiState();
});

test.after(async () => {
  await new Promise(resolve => app.server.close(resolve));
  await sql.end();
});

async function aiState() {
  const generations = await sql`select count(*)::int as count from flamquiz.ai_generations`;
  const usage = await sql`select coalesce(sum(debited_units), 0)::int as debited from flamquiz.profile_ai_usage`;
  return { generations: generations[0].count, debited: usage[0].debited, providerCalls };
}

async function assertNoAi() {
  assert.deepEqual(await aiState(), aiBaseline);
}

async function createFamily(label, suffix) {
  const email = `m181-${label}-${suffix}@example.test`;
  await createParent(SUPABASE_URL, SERVICE_KEY, email);
  const runtime = makeRuntime({
    baseUrl,
    supabaseUrl: SUPABASE_URL,
    anonKey: ANON_KEY,
    revisionResources: { keyring: publicV1 }
  });
  await runtime.signIn(email, PASSWORD);
  await runtime.enrollDevice(`l3-m181-${label}-${suffix}`);
  const family = await runtime.createFamily(`Famille fixture M181 ${label}`);
  const profile = await runtime.createProfile(`Profil fixture ${label}`, family.snapshot.revision, "6e");
  return {
    runtime,
    email,
    familyId: family.family.family_id,
    profileId: profile.profile.profile_id
  };
}

async function publishPersonal(runtime, profileId, payload) {
  const quizId = payload.quizId || payload.id;
  const published = await runtime.publishQuizVersion(profileId, {
    quizId,
    chapterId: "geometrie-et-mesures",
    title: payload.title,
    subject: "Maths",
    level: "6e",
    lessonId: M180_LESSON_ID,
    quizType: "training",
    questions: payload.questions.map((question, index) => ({
      id: `q${index + 1}`,
      choices: question.choiceIds.map(id => ({ id })),
      correctChoiceId: question.choiceIds[question.answer],
      contentClassification: question.contentClassification
    }))
  });
  const quizVersion = published.quiz.quizVersion;
  const document = { ...payload, id: quizId, quizId, quizVersion, profileId };
  await runtime.putProfileDocument(profileId, quizId, document, 0);
  return document;
}

function requestFor(source) {
  return {
    source: { quizId: source.quizId, quizVersion: source.quizVersion },
    questionId: M180_SOURCE_QUESTION_ID,
    questionVersion: M180_QUESTION_VERSION
  };
}

async function resolve(current, source) {
  return await current.runtime.resolveRevisionResource(current.profileId, requestFor(source));
}

async function verify(resolution, profileId, keyOptions, now = currentTime) {
  return await verifyRevisionResolution(resolution, {
    profileId,
    ...keyOptions,
    now,
    cryptoPort: webcrypto,
    requireAuthorization: true
  });
}

async function complete(current, quiz, prefix) {
  const snapshot = await current.runtime.getProfileSnapshot(current.profileId, "m153");
  const result = await current.runtime.completeQuiz(current.profileId, {
    operationId: `op-${prefix}`,
    attemptId: `attempt-${prefix}`,
    quizId: quiz.quizId,
    quizVersion: quiz.quizVersion,
    baseRevision: snapshot.snapshot.revision,
    answers: quiz.questions.map((question, index) => ({
      questionId: `q${index + 1}`,
      choiceId: question.choiceIds[question.answer]
    }))
  });
  assert.equal(result.status, "applied", JSON.stringify(result));
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

test("M181 — rotation, grâce, retrait et révocation sur le vrai service M180", async t => {
  const suffix = Date.now();
  const familyA = await createFamily("a", suffix);
  const familyB = await createFamily("b", suffix);
  const familySnapshot = await familyA.runtime.getFamilySnapshot();
  const second = await familyA.runtime.createProfile("Profil A2 M181", familySnapshot.snapshot.revision, "6e");
  const otherProfileA = { ...familyA, profileId: second.profile.profile_id };
  let source;
  let oldResolution;
  let newResolution;
  let historicalAttempts;

  await t.test("le endpoint public et la résolution personnelle réelle sont signés sans fuite ni accès croisé", async () => {
    const response = await fetch(baseUrl + "/revision-keyring");
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(payload.keyring, publicV1);
    assert.deepEqual(await familyA.runtime.getRevisionKeyring(), publicV1);
    const serialized = JSON.stringify(payload);
    for (const pair of [oldPair, newPair, thirdPair]) assert.equal(serialized.includes(pair.privateKey), false);

    const resource = await publishPersonal(familyA.runtime, familyA.profileId, {
      ...createM180ResourcePayload(),
      id: `m181-personal-resource-${suffix}`,
      quizId: `m181-personal-resource-${suffix}`,
      title: "TEST SYNTHÉTIQUE M181 — NE PAS PUBLIER"
    });
    source = await publishPersonal(familyA.runtime, familyA.profileId, createM180PersonalSourcePayload({
      quizId: `m181-personal-source-${suffix}`,
      quizVersion: "v-pending",
      profileId: familyA.profileId,
      resourceIdentity: resource,
      resourceScope: "personal"
    }));
    oldResolution = (await resolve(familyA, source)).resolution;
    assert.equal(oldResolution.status, "available");
    assert.equal(oldResolution.offlineAuthorization.payload.keyId, oldPair.keyId);
    const verified = await verify(oldResolution, familyA.profileId, { keyring: publicV1 });
    assert.equal(verified.status, "valid", JSON.stringify(verified));
    assert.equal(verified.keyringVersion, 1);
    await assert.rejects(() => resolve(familyB, source), error => error.status === 404 && error.code === "REVISION_SOURCE_NOT_FOUND");
    await assert.rejects(() => resolve(otherProfileA, source), error => error.status === 404 && error.code === "REVISION_SOURCE_NOT_FOUND");
    assert.equal((await verify(oldResolution, familyB.profileId, { keyring: publicV1 })).reason, "profile_mismatch");

    await complete(familyA, oldResolution.revisionQuiz, `m181-history-${suffix}`);
    historicalAttempts = await sql`select * from flamquiz.attempts where family_id = ${familyA.familyId} and profile_id = ${familyA.profileId} order by attempt_id`;
    assert.equal(historicalAttempts.length, 1);
    await assertNoAi();
  });

  await t.test("une rotation normale conserve l’ancien grant pendant la grâce et signe avec la nouvelle clé", async () => {
    currentTime = T1;
    await restart(appOptions(v2));
    assert.deepEqual(await familyA.runtime.getRevisionKeyring(), publicV2);
    const previous = await verify(oldResolution, familyA.profileId, { keyring: publicV2 });
    assert.equal(previous.status, "valid", JSON.stringify(previous));
    assert.equal(previous.keyId, oldPair.keyId);
    assert.equal(previous.keyringVersion, 2);

    const resolved = await resolve(familyA, source);
    newResolution = resolved.resolution;
    assert.equal(resolved.duplicate, true);
    assert.equal(newResolution.revisionQuiz.quizId, oldResolution.revisionQuiz.quizId);
    assert.equal(newResolution.offlineAuthorization.payload.keyId, newPair.keyId);
    assert.equal((await verify(newResolution, familyA.profileId, { keyring: publicV2 })).status, "valid");
    assert.equal((await verify(newResolution, familyA.profileId, { keyring: publicV1 })).reason, "key_unknown");

    const badSignature = clone(newResolution);
    const signature = badSignature.offlineAuthorization.signature;
    badSignature.offlineAuthorization.signature = (signature[0] === "A" ? "B" : "A") + signature.slice(1);
    assert.equal((await verify(badSignature, familyA.profileId, { keyring: publicV2 })).reason, "signature_invalid");
    const unknown = clone(newResolution);
    unknown.offlineAuthorization.payload.keyId = "0".repeat(64);
    assert.equal((await verify(unknown, familyA.profileId, { keyring: publicV2 })).reason, "key_unknown");
    assert.equal((await verify(oldResolution, familyA.profileId, { keyring: publicV2 }, new Date(T0.getTime() + TTL_MS + 1))).reason, "grant_expired");
    await assertNoAi();
  });

  await t.test("la fin de grâce puis le retrait refusent l’ancienne clé sans modifier le nouvel grant", async () => {
    currentTime = T2;
    const graceExpired = await verify(oldResolution, familyA.profileId, { keyring: publicV2 });
    assert.equal(graceExpired.status, "expired");
    assert.equal(graceExpired.reason, "key_acceptance_expired");
    await restart(appOptions(v3));
    assert.equal((await verify(oldResolution, familyA.profileId, { keyring: publicV3 })).reason, "key_retired");
    assert.equal((await verify(newResolution, familyA.profileId, { keyring: publicV3 })).status, "valid");
    await assertNoAi();
  });

  await t.test("une compromission révoque immédiatement le grant après synchronisation et préserve l’historique", async () => {
    currentTime = T3;
    await restart(appOptions(v4));
    const revoked = await verify(newResolution, familyA.profileId, { keyring: publicV4 });
    assert.equal(revoked.status, "invalid");
    assert.equal(revoked.reason, "key_revoked");
    assert.equal((await verify(oldResolution, familyA.profileId, { keyring: publicV4 })).reason, "key_retired");
    const thirdResolution = (await resolve(familyA, source)).resolution;
    assert.equal(thirdResolution.offlineAuthorization.payload.keyId, thirdPair.keyId);
    assert.equal((await verify(thirdResolution, familyA.profileId, { keyring: publicV4 })).status, "valid");
    assert.equal((await verify(thirdResolution, otherProfileA.profileId, { keyring: publicV4 })).reason, "profile_mismatch");
    const attempts = await sql`select * from flamquiz.attempts where family_id = ${familyA.familyId} and profile_id = ${familyA.profileId} order by attempt_id`;
    assert.deepEqual(attempts, historicalAttempts);
    await assertNoAi();
  });

  await t.test("le mode legacy reste compatible et n’expose pas de faux trousseau", async () => {
    const options = appOptions(null);
    options.revisionOfflinePrivateKey = oldPair.privateKey;
    await restart(options);
    const response = await fetch(baseUrl + "/revision-keyring");
    assert.equal(response.status, 404);
    assert.equal((await response.json()).code, "REVISION_KEYRING_NOT_CONFIGURED");
    assert.equal(await familyA.runtime.getRevisionKeyring(), null);
    assert.equal((await verify(oldResolution, familyA.profileId, { publicKey: oldPair.publicKey })).status, "valid");
    await assertNoAi();
  });
});
