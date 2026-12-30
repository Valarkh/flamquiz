import test from "node:test";
import assert from "node:assert/strict";
import { scrypt as scryptCallback, randomBytes } from "node:crypto";
import { promisify } from "node:util";
import { createPinClient, createMemoryPinStorage, createBrowserPinStorage, checkPinPolicy, lockDurationMs } from "../src/pin.js";

const scrypt = promisify(scryptCallback);
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

// Port scrypt identique au matériel appareil du backend (sel appareil, sans pepper).
async function scryptPort(pin, saltHex) {
  const derived = await scrypt(String(pin), Buffer.from(saltHex, "hex"), 64, SCRYPT_OPTIONS);
  return Buffer.from(derived).toString("hex");
}

function makeHarness({ pin = "1234", revision = 1 } = {}) {
  let now = 1_000_000;
  const storage = createMemoryPinStorage();
  const server = { pin, pinEnabled: true, revision, failures: 0, lockedUntil: 0, online: true, deviceSalt: null, deviceHash: null };

  async function issueMaterial() {
    server.deviceSalt = randomBytes(16).toString("hex");
    server.deviceHash = await scryptPort(server.pin, server.deviceSalt);
    return { deviceSalt: server.deviceSalt, verifierHash: server.deviceHash, pinRevision: server.revision, credentialVersion: 1 };
  }

  const runtime = {
    async verifyProfilePin(_profileId, candidate) {
      if (!server.online) { const e = new Error("offline"); e.code = "NETWORK_UNAVAILABLE"; throw e; }
      if (!server.pinEnabled) return { ok: true, pinEnabled: false, pinRevision: server.revision };
      if (server.lockedUntil > now) {
        const e = new Error("locked"); e.code = "PIN_LOCKED";
        e.details = { retryAfter: Math.ceil((server.lockedUntil - now) / 1000) };
        throw e;
      }
      if (candidate !== server.pin) {
        server.failures += 1;
        if (server.failures >= 5) {
          const duration = Math.min(30_000 * 2 ** (server.failures - 5), 900_000);
          server.lockedUntil = now + duration;
          const e = new Error("locked"); e.code = "PIN_LOCKED";
          e.details = { retryAfter: Math.ceil(duration / 1000) };
          throw e;
        }
        const e = new Error("wrong"); e.code = "PIN_INCORRECT";
        throw e;
      }
      server.failures = 0;
      server.lockedUntil = 0;
      return { ok: true, pinEnabled: true, pinRevision: server.revision, deviceVerifier: await issueMaterial() };
    },
    async setProfilePin(_profileId, body) {
      if (body.baseRevision !== server.revision) { const e = new Error("stale"); e.code = "PIN_REVISION_CONFLICT"; throw e; }
      server.pin = body.newPin;
      server.pinEnabled = true;
      server.revision += 1;
      return { ok: true, pinEnabled: true, pinRevision: server.revision, deviceVerifier: await issueMaterial() };
    },
    async removeProfilePin(_profileId, _body) {
      server.pinEnabled = false;
      server.revision += 1;
      return { ok: true, pinEnabled: false, pinRevision: server.revision };
    }
  };

  const makeClient = (storageOverride = storage) => createPinClient({
    runtime, profileId: "profile-A", storage: storageOverride, scryptPort, now: () => now
  });

  return { server, runtime, storage, makeClient, advance: ms => { now += ms; } };
}

test("politique PIN 4-6 chiffres", () => {
  assert.doesNotThrow(() => checkPinPolicy("1234"));
  assert.doesNotThrow(() => checkPinPolicy("123456"));
  assert.throws(() => checkPinPolicy("123"), /4 to 6 digits/);
  assert.throws(() => checkPinPolicy("1234567"), /4 to 6 digits/);
  assert.throws(() => checkPinPolicy("12a4"), /4 to 6 digits/);
});

test("échelle de verrouillage : 30 s puis progressive plafonnée à 15 min", () => {
  assert.equal(lockDurationMs(4), 0);
  assert.equal(lockDurationMs(5), 30_000);
  assert.equal(lockDurationMs(6), 60_000);
  assert.equal(lockDurationMs(10), 900_000);
  assert.equal(lockDurationMs(40), 900_000);
});

test("déverrouillage en ligne puis repli hors ligne avec matériel synchronisé", async () => {
  const h = makeHarness();
  const client = h.makeClient();
  const online = await client.unlock("1234");
  assert.equal(online.opened, true);
  assert.equal((await client.getState()).hasOfflineVerifier, true);

  h.server.online = false;
  const offline = await client.unlock("1234");
  assert.equal(offline.offline, true);
  await assert.rejects(() => client.unlock("9999"), error => error.code === "PIN_INCORRECT");
});

test("unlock PIN obsolète après réponse réseau : aucun vérificateur ni compteur local n'est appliqué", async () => {
  const h = makeHarness();
  const client = h.makeClient();
  let release;
  let started;
  const gate = new Promise(resolve => { release = resolve; });
  const began = new Promise(resolve => { started = resolve; });
  const original = h.runtime.verifyProfilePin;
  h.runtime.verifyProfilePin = async (...args) => {
    started();
    await gate;
    return original(...args);
  };
  let active = true;
  const pending = client.unlock("1234", { isCurrent: () => active });
  await began;
  active = false;
  release();
  const result = await pending;
  assert.deepEqual(result, { cancelled: true });
  assert.equal((await client.getState()).hasOfflineVerifier, false);
  assert.equal((await client.getState()).pinRevision, 0);
});

test("verrouillage local persistant : 5 échecs hors ligne, 30 s puis progressif, résistant au redémarrage", async () => {
  const h = makeHarness();
  const client = h.makeClient();
  await client.unlock("1234");
  h.server.online = false;

  for (let i = 0; i < 4; i += 1) {
    await assert.rejects(() => client.unlock("0000"), error => error.code === "PIN_INCORRECT");
  }
  await assert.rejects(() => client.unlock("0000"), error => error.code === "PIN_LOCKED" && error.retryAfter === 30);

  // Redémarrage simulé : nouveau client, même stockage → verrouillage conservé.
  const restarted = h.makeClient();
  assert.equal((await restarted.getState()).locked, true);
  await assert.rejects(() => restarted.unlock("1234"), error => error.code === "PIN_LOCKED");

  h.advance(30_000);
  await assert.rejects(() => restarted.unlock("0000"), error => error.code === "PIN_LOCKED" && error.retryAfter === 60);
  assert.equal((await restarted.getState()).retryAfter <= 60, true);
});

test("verrouillage serveur miroir, jamais réinitialisable par effacement local", async () => {
  const h = makeHarness();
  const client = h.makeClient();
  for (let i = 0; i < 5; i += 1) {
    await assert.rejects(() => client.unlock("0000"), error => ["PIN_INCORRECT", "PIN_LOCKED"].includes(error.code));
  }
  assert.equal(h.server.lockedUntil > 0, true);

  // Stockage local entièrement effacé : le serveur reste l'autorité.
  const freshClient = h.makeClient(createMemoryPinStorage());
  await assert.rejects(() => freshClient.unlock("1234"), error => error.code === "PIN_LOCKED");
});

test("synchronisation monotone : ancien état ignoré, suppression récente prévalante", async () => {
  const h = makeHarness({ revision: 7 });
  const client = h.makeClient();
  await client.unlock("1234");
  assert.equal((await client.getState()).hasOfflineVerifier, true);

  const older = await client.syncFromFamilySnapshot({ data: { profiles: [{ profileId: "profile-A", pinEnabled: false, pinRevision: 6 }] } });
  assert.equal(older.applied, false);
  assert.equal((await client.getState()).hasOfflineVerifier, true);

  const newer = await client.syncFromFamilySnapshot({ data: { profiles: [{ profileId: "profile-A", pinEnabled: false, pinRevision: 8 }] } });
  assert.equal(newer.applied, true);
  assert.equal(newer.pinEnabled, false);
  assert.equal((await client.getState()).hasOfflineVerifier, false);
});

test("un état local obsolète ne peut jamais écraser une version serveur plus récente", async () => {
  const h = makeHarness({ revision: 3 });
  const client = h.makeClient();
  await assert.rejects(
    () => client.setOwnPin({ newPin: "5678", confirmNewPin: "5678", baseRevision: 2 }),
    error => error.code === "PIN_REVISION_CONFLICT"
  );
  assert.equal((await client.getState()).pinRevision, 0);

  const result = await client.setOwnPin({ newPin: "5678", confirmNewPin: "5678", baseRevision: 3 });
  assert.equal(result.pinRevision, 4);
  assert.equal((await client.getState()).pinRevision, 4);
});

test("rotation du matériel après changement de PIN : ancien PIN invalide hors ligne", async () => {
  const h = makeHarness();
  const client = h.makeClient();
  await client.unlock("1234");
  await client.setOwnPin({ currentPin: "1234", newPin: "5678", confirmNewPin: "5678", baseRevision: 1 });

  h.server.online = false;
  const opened = await client.unlock("5678");
  assert.equal(opened.offline, true);
  await assert.rejects(() => client.unlock("1234"), error => error.code === "PIN_INCORRECT");
});

test("suppression du PIN : plus de matériel local, réouverture sans PIN", async () => {
  const h = makeHarness();
  const client = h.makeClient();
  await client.unlock("1234");
  await client.removeOwnPin({ currentPin: "1234", baseRevision: 1 });
  assert.equal((await client.getState()).hasOfflineVerifier, false);
  assert.equal((await client.getState()).pinEnabled, false);

  const result = await client.unlock("1234");
  // En ligne, le serveur confirme l'absence de PIN : le profil s'ouvre sans code.
  assert.equal(result.pinEnabled, false);

  h.server.online = false;
  // Sans matériel local et sans réseau, une revérification en ligne est exigée.
  await assert.rejects(() => client.unlock("1234"), error => error.code === "PIN_ONLINE_REQUIRED");
});

test("attribution des opérations : le profil d'origine est capturé et stable", async () => {
  const h = makeHarness();
  const client = h.makeClient();
  const context = client.captureOperationContext();
  assert.equal(context.profileId, "profile-A");
  const version = context.profileContextVersion;
  client.switchContext();
  const after = client.captureOperationContext();
  assert.equal(after.profileId, "profile-A");
  assert.equal(after.profileContextVersion, version + 1);
  assert.equal(context.profileId, "profile-A");
});



test("rotation distante : échec setItem ne restaure jamais l'ancien vérificateur après redémarrage", async () => {
  const h = makeHarness();
  const seedClient = h.makeClient();
  await seedClient.unlock("1234");
  const key = "flamquiz.pin.v1.profile-A";
  const oldState = JSON.parse((await h.storage.get(key)));
  assert.ok(oldState.deviceVerifier);

  const values = new Map([[key, JSON.stringify(oldState)]]);
  const failingStorage = {
    getItem(name) { return values.get(name) ?? null; },
    removeItem(name) { values.delete(name); },
    setItem() { throw new Error("quota exceeded"); }
  };
  const client = h.makeClient(createBrowserPinStorage(failingStorage));
  h.server.pin = "5678";
  h.server.revision = 2;

  await assert.rejects(
    () => client.syncFromFamilySnapshot({ data: { profiles: [{ profileId: "profile-A", pinEnabled: true, pinRevision: 2 }] } }),
    error => error.code === "PIN_STORAGE_UNAVAILABLE"
  );
  assert.equal(values.has(key), false, "l'ancien vérificateur est supprimé avant la tentative d'écriture");

  // Un nouveau contexte ne peut plus utiliser l'ancien matériel, même hors ligne.
  const restarted = h.makeClient(createBrowserPinStorage(failingStorage));
  h.server.online = false;
  await assert.rejects(() => restarted.unlock("1234"), error => error.code === "PIN_ONLINE_REQUIRED");
});

test("stockage PIN navigateur : une révocation est persistée avant toute écriture facultative", async () => {
  const key = "flamquiz.pin.v1.profile-A";
  const values = new Map([[key, JSON.stringify({
    pinEnabled: true, appliedPinRevision: 1, deviceVerifier: { deviceSalt: "aa", verifierHash: "bb", pinRevision: 1 }
  })]]);
  const storage = {
    getItem(name) { return values.get(name) ?? null; },
    removeItem(name) { values.delete(name); },
    setItem(name, value) { values.set(name, value); }
  };
  const adapter = createBrowserPinStorage(storage);
  await adapter.set(key, JSON.stringify({ pinEnabled: true, appliedPinRevision: 2, deviceVerifier: null }));
  assert.equal(values.has(key), true);
  assert.equal(JSON.parse(values.get(key)).deviceVerifier, null);
  assert.equal(JSON.parse(values.get(key)).appliedPinRevision, 2);
});

test("rotation distante du PIN invalide immédiatement l’ancien vérificateur hors ligne", async () => {
  const h = makeHarness();
  const client = h.makeClient();

  // L'appareil possède initialement un vérificateur synchronisé pour 1234.
  await client.unlock("1234");
  assert.equal((await client.getState()).hasOfflineVerifier, true);

  // Le PIN change sur un autre appareil : le snapshot familial apporte une révision plus récente.
  h.server.pin = "5678";
  h.server.revision = 2;
  const applied = await client.syncFromFamilySnapshot({
    data: { profiles: [{ profileId: "profile-A", pinEnabled: true, pinRevision: 2 }] }
  });
  assert.equal(applied.applied, true);
  assert.equal((await client.getState()).hasOfflineVerifier, false);

  // Tant que le nouveau PIN n'a pas été vérifié en ligne, aucun PIN ne peut ouvrir hors ligne.
  h.server.online = false;
  await assert.rejects(() => client.unlock("1234"), error => error.code === "PIN_ONLINE_REQUIRED");
  await assert.rejects(() => client.unlock("5678"), error => error.code === "PIN_ONLINE_REQUIRED");

  // La vérification en ligne du nouveau PIN installe un nouveau vérificateur local.
  h.server.online = true;
  const online = await client.unlock("5678");
  assert.equal(online.opened, true);
  assert.equal((await client.getState()).hasOfflineVerifier, true);

  // Après resynchronisation, seul le nouveau PIN fonctionne hors ligne.
  h.server.online = false;
  const offline = await client.unlock("5678");
  assert.equal(offline.offline, true);
  await assert.rejects(() => client.unlock("1234"), error => error.code === "PIN_INCORRECT");
});


test("rotation distante : retry de la même révision après échec de removeItem et setItem", async () => {
  const h = makeHarness();
  const seed = h.makeClient();
  await seed.unlock("1234");
  const key = "flamquiz.pin.v1.profile-A";
  const values = new Map([[key, JSON.stringify(JSON.parse(await h.storage.get(key)))]]);
  let failRemove = true;
  let failWrite = true;
  const rawStorage = {
    getItem(name) { return values.get(name) ?? null; },
    removeItem(name) { if (failRemove) throw new Error("remove denied"); values.delete(name); },
    setItem(name, value) { if (failWrite) throw new Error("write denied"); values.set(name, String(value)); }
  };
  const client = h.makeClient(createBrowserPinStorage(rawStorage));
  h.server.pin = "5678";
  h.server.revision = 2;
  const snapshot = { data: { profiles: [{ profileId: "profile-A", pinEnabled: true, pinRevision: 2 }] } };

  await assert.rejects(() => client.syncFromFamilySnapshot(snapshot),
    error => error.code === "PIN_STORAGE_UNAVAILABLE");
  h.server.online = false;
  await assert.rejects(() => client.unlock("1234"),
    error => error.code === "PIN_ONLINE_REQUIRED");

  failRemove = false;
  failWrite = false;
  const retried = await client.syncFromFamilySnapshot(snapshot);
  assert.equal(retried.applied, true);
  assert.equal((await client.getState()).pinRevision, 2);
  assert.equal((await client.getState()).hasOfflineVerifier, false);
  const restarted = h.makeClient(createBrowserPinStorage(rawStorage));
  await assert.rejects(() => restarted.unlock("1234"),
    error => error.code === "PIN_ONLINE_REQUIRED");
});

test("rotation distante : removeItem en échec est compensé par un setItem révoqué", async () => {
  const h = makeHarness();
  const seed = h.makeClient();
  await seed.unlock("1234");
  const key = "flamquiz.pin.v1.profile-A";
  const values = new Map([[key, JSON.stringify(JSON.parse(await h.storage.get(key)))]]);
  const rawStorage = {
    getItem(name) { return values.get(name) ?? null; },
    removeItem() { throw new Error("remove denied"); },
    setItem(name, value) { values.set(name, String(value)); }
  };
  const client = h.makeClient(createBrowserPinStorage(rawStorage));
  h.server.pin = "5678";
  h.server.revision = 2;
  const result = await client.syncFromFamilySnapshot({
    data: { profiles: [{ profileId: "profile-A", pinEnabled: true, pinRevision: 2 }] }
  });
  assert.equal(result.applied, true);
  assert.equal(JSON.parse(values.get(key)).deviceVerifier, null);
  const restarted = h.makeClient(createBrowserPinStorage(rawStorage));
  h.server.online = false;
  await assert.rejects(() => restarted.unlock("1234"),
    error => error.code === "PIN_ONLINE_REQUIRED");
});

test("stockage navigateur absent : la synchronisation PIN échoue sans faux succès", async () => {
  const h = makeHarness();
  const client = h.makeClient(createBrowserPinStorage(null));
  const result = await client.syncFromFamilySnapshot({
    data: { profiles: [{ profileId: "profile-A", pinEnabled: false, pinRevision: 2 }] }
  }).then(() => null, error => error);
  assert.equal(result?.code, "PIN_STORAGE_UNAVAILABLE");
});
