import { createApiClient } from "./api-client.js";
import { createSupabaseAuth } from "./supabase-auth.js";
import { createOperationId as createP9OperationId, createP9RuntimeGate } from "./p9-gate.js";

function assert(condition, message) {
  if (!condition) throw new TypeError(message);
}

export function createFlamQuizRuntime({
  config,
  createSupabaseClient,
  fetchImpl = globalThis.fetch,
  deviceStorage,
  deviceName = "Navigateur",
  p9Options = {}
}) {
  assert(config?.api?.baseUrl, "validated runtime config is required");
  assert(config?.supabase?.url && config?.supabase?.anonKey, "validated Supabase config is required");
  assert(deviceStorage && typeof deviceStorage.get === "function" && typeof deviceStorage.set === "function", "deviceStorage adapter is required");

  let p9Gate = null;
  const auth = createSupabaseAuth({
    createClient: createSupabaseClient,
    config: config.supabase,
    fetchImpl,
    hooks: config.p9 ? {
      beforeSignup: () => p9Gate.beforeSignup(),
      afterSignup: () => p9Gate.afterSignup(),
      restoreSession: session => p9Gate.restoreSession(session),
      beforeRefresh: session => p9Gate.beforeRefresh(session),
      afterRefresh: session => p9Gate.afterRefresh(session)
    } : null
  });
  const api = createApiClient({
    baseUrl: config.api.baseUrl,
    getAccessToken: async () => (await auth.getSession())?.access_token ?? null,
    getSession: options => auth.getSession(options),
    getDeviceId: async () => deviceStorage.get(),
    fetchImpl,
    beforeRequest: config.p9 ? context => {
      if (context.path === "/sessions/logout" || context.path === "/sessions/revoke-all"
        || /^\/devices\/[0-9a-f-]{36}\/revoke$/.test(context.path)) return {};
      return p9Gate.beforeRequest(context);
    } : null
  });
  if (config.p9) {
    p9Gate = createP9RuntimeGate({
      config,
      fetchImpl,
      deviceStorage,
      storage: p9Options.storage ?? globalThis.sessionStorage,
      channel: p9Options.channel ?? null,
      hashPort: p9Options.hashPort,
      operationIdFactory: p9Options.operationIdFactory
    });
  }

  async function requireSession({ bypassP9 = false } = {}) {
    const session = await auth.getSession({ bypassP9 });
    if (!session?.access_token || !session?.user?.id) {
      const error = new Error("Authentication is required");
      error.code = "SESSION_REQUIRED";
      throw error;
    }
    return session;
  }

  async function enrollDevice(name = deviceName) {
    await requireSession();
    const existing = await deviceStorage.get();
    if (existing) return { deviceId: existing, duplicate: true };
    const result = await api.request("/devices/enroll", {
      method: "POST", body: { name }, requireDevice: false
    });
    assert(typeof result.deviceId === "string" && result.deviceId.length > 0, "server did not return a device id");
    await deviceStorage.set(result.deviceId);
    return result;
  }

  async function ensureDevice() {
    const existing = await deviceStorage.get();
    if (existing) return existing;
    return (await enrollDevice()).deviceId;
  }

  const runtime = Object.freeze({
    auth,
    async getSession() { return auth.getSession(); },
    async signUp(email, password) { return auth.signUp(email, password); },
    async signIn(email, password) { return auth.signIn(email, password); },
    async signInAnonymously() { return auth.signInAnonymously(); },
    async bootstrapGuest({ displayName, familyName, level } = {}) {
      await requireSession();
      await ensureDevice();
      return api.request("/guest/bootstrap", {
        method: "POST",
        body: { displayName, familyName, level }
      });
    },
    async provisionAdult() {
      await requireSession();
      await ensureDevice();
      return api.request("/account/adult/provision", { method: "POST", body: {} });
    },
    async startGuestConversion(email, intentId, { resend = false } = {}) {
      await requireSession();
      await ensureDevice();
      assert(typeof email === "string" && email.trim(), "email is required");
      assert(typeof intentId === "string" && /^[0-9a-f-]{36}$/i.test(intentId), "valid conversion intentId is required");
      return api.request("/account/conversion/start", {
        method: "POST",
        body: { email: email.trim(), intentId, ...(resend ? { resend: true } : {}) }
      });
    },
    async getConversionStatus(intentId) {
      await requireSession();
      assert(typeof intentId === "string" && /^[0-9a-f-]{36}$/i.test(intentId), "valid conversion intentId is required");
      return api.request("/account/conversion/status?intent=" + encodeURIComponent(intentId), { requireDevice: false });
    },
    async completeRegistration(intentId) {
      await requireSession();
      await ensureDevice();
      assert(typeof intentId === "string" && /^[0-9a-f-]{36}$/i.test(intentId), "valid conversion intentId is required");
      return api.request("/account/complete-registration", { method: "POST", body: { intentId } });
    },
    async signOut() {
      const session = await auth.getSession({ bypassP9: true });
      if (session?.access_token && await deviceStorage.get()) {
        await api.request("/sessions/logout", { method: "POST", body: {}, bypassP9: true });
      }
      await auth.signOut();
      await deviceStorage.set(null);
      p9Gate?.afterSignup();
    },
    enrollDevice,
    async getDeviceId() {
      await requireSession();
      return ensureDevice();
    },
    async createFamily(name) {
      await requireSession();
      await ensureDevice();
      return api.request("/family", { method: "POST", body: { name } });
    },
    async getFamilySnapshot() {
      await requireSession();
      await ensureDevice();
      return api.request("/family/snapshot");
    },
    async createProfile(displayName, baseRevision, level) {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles", {
        method: "POST",
        body: { displayName, baseRevision, ...(typeof level === "string" && level ? { level } : {}) }
      });
    },
    // M165.1 — changement de niveau contrôlé serveur (liste blanche + CAS de révision).
    async setProfileLevel(profileId, level, baseRevision) {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/level", {
        method: "POST", body: { level, baseRevision }
      });
    },
    async getProfileSnapshot(profileId, format = "dec035") {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/snapshot?format=" + encodeURIComponent(format));
    },
    async getProfileDocuments(profileId) {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/documents");
    },
    async publishQuizVersion(profileId, quiz) {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/quizzes", {
        method: "POST", body: quiz
      });
    },
    async updateQuizMetadata(profileId, quizId, metadata) {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/quizzes/" + encodeURIComponent(quizId) + "/metadata", {
        method: "POST", body: metadata
      });
    },
    async putProfileDocument(profileId, documentId, data, baseRevision) {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/documents/" + encodeURIComponent(documentId), {
        method: "PUT", body: { data, baseRevision }
      });
    },
    async completeQuiz(profileId, completion, { p9RuleVersion = undefined } = {}) {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/completions", {
        method: "POST", body: completion, p9RuleVersion
      });
    },
    async getCompletionOperationStatus(profileId, status, { p9RuleVersion = undefined } = {}) {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/completions/status", {
        method: "POST", body: status, p9RuleVersion
      });
    },
    async getAttempt(profileId, attemptId) {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/attempts/" + encodeURIComponent(attemptId));
    },
    async revokeAllDevices() {
      await requireSession({ bypassP9: true });
      const existing = await deviceStorage.get();
      const result = existing
        ? await api.request("/sessions/revoke-all", { method: "POST", body: {}, bypassP9: true })
        : { revoked: true, scope: "local" };
      await auth.signOut();
      await deviceStorage.set(null);
      p9Gate?.afterSignup();
      return result;
    },
    async setProfilePin(profileId, body) {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/pin/set", { method: "POST", body });
    },
    async verifyProfilePin(profileId, pin) {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/pin/verify", { method: "POST", body: { pin } });
    },
    async removeProfilePin(profileId, body) {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/pin/remove", { method: "POST", body });
    },
    async getProfilePinDevice(profileId) {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/pin/device");
    },
    async generateQuiz({ profileId, prompt, images, level, chapterId, generationId, signal, onProgress }) {
      await requireSession();
      await ensureDevice();
      assert(typeof profileId === "string" && profileId.length > 0, "profileId is required for quiz generation");
      if (config.ai.provider !== "server") {
        const error = new Error("Quiz generation is not configured yet");
        error.code = "AI_PROVIDER_NOT_CONFIGURED";
        throw error;
      }
      // M168 — generationId porte l'idempotence durable de l'intention (registre serveur).
      const effectiveGenerationId = typeof generationId === "string" && generationId
        ? generationId
        : config.p9 ? `gen-${createP9OperationId()}` : null;
      const result = await api.request("/profiles/" + encodeURIComponent(profileId) + "/ai/quiz", {
        method: "POST",
        body: { prompt, images, level, chapterId, ...(effectiveGenerationId ? { generationId: effectiveGenerationId } : {}) },
        signal
      });
      if (typeof onProgress === "function") onProgress("completed");
      return {
        quiz: result.quiz,
        generation: result.generation ?? null,
        documentRevision: result.documentRevision ?? null,
        duplicate: result.duplicate === true,
        quota: result.quota ?? null
      };
    },
    async getAiGeneration(profileId, generationId) {
      await requireSession();
      await ensureDevice();
      assert(typeof profileId === "string" && profileId.length > 0, "profileId is required");
      assert(typeof generationId === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(generationId), "generationId is invalid");
      // M168 — récupération scopée famille/profil : jamais le résultat d'un autre profil.
      const result = await api.request("/profiles/" + encodeURIComponent(profileId) + "/ai/quiz/" + encodeURIComponent(generationId));
      return { generation: result.generation ?? null, quiz: result.quiz ?? null };
    },
    async getAiQuota(profileId) {
      await requireSession();
      await ensureDevice();
      assert(typeof profileId === "string" && profileId.length > 0, "profileId is required");
      const result = await api.request("/profiles/" + encodeURIComponent(profileId) + "/ai/quota");
      return result.quota ?? null;
    },
    ...(p9Gate ? {
      p9StampCompletion: entry => p9Gate.stampCompletion(entry),
      p9BeforeCompletionSend: (operation, send) => p9Gate.beforeCompletionSend(operation, send)
    } : {})
  });
  if (p9Gate) p9Gate.attachRuntime(runtime);
  return runtime;
}

export function createBrowserDeviceStorage(storage = globalThis.localStorage) {
  const key = "flamquiz.device-id.v1";
  return {
    async get() {
      try { return storage?.getItem(key) ?? null; } catch { return null; }
    },
    async set(value) {
      try {
        if (value == null) storage?.removeItem(key);
        else storage?.setItem(key, String(value));
      } catch {
        const error = new Error("This browser cannot persist the device registration");
        error.code = "DEVICE_STORAGE_UNAVAILABLE";
        throw error;
      }
    }
  };
}
