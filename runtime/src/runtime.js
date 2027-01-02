import { createApiClient, RuntimeApiError } from "./api-client.js";
import { createSupabaseAuth } from "./supabase-auth.js";

function assert(condition, message) {
  if (!condition) throw new TypeError(message);
}

export function createFlamQuizRuntime({
  config,
  createSupabaseClient,
  fetchImpl = globalThis.fetch,
  deviceStorage,
  authStorage,
  deviceName = "Navigateur"
}) {
  assert(config?.api?.baseUrl, "validated runtime config is required");
  assert(config?.supabase?.url && config?.supabase?.anonKey, "validated Supabase config is required");
  assert(deviceStorage && typeof deviceStorage.get === "function" && typeof deviceStorage.set === "function", "deviceStorage adapter is required");

  const auth = createSupabaseAuth({ createClient: createSupabaseClient, config: config.supabase, storage: authStorage });
  const api = createApiClient({
    baseUrl: config.api.baseUrl,
    getAccessToken: async () => (await auth.getSession())?.access_token ?? null,
    getDeviceId: async () => deviceStorage.get(),
    fetchImpl
  });

  async function getRevisionKeyring() {
    let response;
    try {
      response = await fetchImpl(new URL("revision-keyring", config.api.baseUrl + "/"), {
        method: "GET",
        headers: { accept: "application/json" },
        credentials: "omit",
        cache: "no-store",
        redirect: "error"
      });
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      throw new RuntimeApiError(0, "NETWORK_UNAVAILABLE", "The revision keyring could not be reached", true);
    }
    let payload = {};
    try { payload = await response.json(); } catch {}
    if (response.status === 404 && payload?.code === "REVISION_KEYRING_NOT_CONFIGURED") return null;
    if (!response.ok || payload?.ok === false) {
      throw new RuntimeApiError(response.status, payload?.code, payload?.message, payload?.retryable === true);
    }
    if (!payload?.keyring) throw new RuntimeApiError(response.status, "REVISION_KEYRING_INVALID", "Invalid revision keyring response");
    return payload.keyring;
  }

  async function requireSession() {
    const session = await auth.getSession();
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

  async function curatorRequest(path, { method = "GET", body, filters = null } = {}) {
    await requireSession();
    await ensureDevice();
    assert(typeof path === "string" && path.startsWith("/curator/"), "invalid curator path");
    const query = filters ? new URLSearchParams(Object.entries(filters).filter(([_key, value]) => value !== undefined && value !== null && value !== "")) : null;
    const suffix = query && [...query].length > 0 ? `?${query}` : "";
    return api.request(path + suffix, { method, ...(body === undefined ? {} : { body }) });
  }

  return Object.freeze({
    auth,
    async getSession() { return auth.getSession(); },
    async getOfflineSession() { return auth.getOfflineSession(); },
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
    async startGuestConversion(email, intentId, { resend = false, isCurrent = () => true } = {}) {
      await requireSession();
      if (!isCurrent()) return { cancelled: true };
      await ensureDevice();
      if (!isCurrent()) return { cancelled: true };
      assert(typeof email === "string" && email.trim(), "email is required");
      assert(typeof intentId === "string" && /^[0-9a-f-]{36}$/i.test(intentId), "valid conversion intentId is required");
      return api.request("/account/conversion/start", {
        method: "POST",
        body: { email: email.trim(), intentId, ...(resend ? { resend: true } : {}) }
      });
    },
    async getConversionStatus(intentId, { isCurrent = () => true } = {}) {
      await requireSession();
      if (!isCurrent()) return { cancelled: true };
      await ensureDevice();
      if (!isCurrent()) return { cancelled: true };
      assert(typeof intentId === "string" && /^[0-9a-f-]{36}$/i.test(intentId), "valid conversion intentId is required");
      return api.request("/account/conversion/status?intent=" + encodeURIComponent(intentId));
    },
    async completeRegistration(intentId, { isCurrent = () => true } = {}) {
      await requireSession();
      if (!isCurrent()) return { cancelled: true };
      await ensureDevice();
      if (!isCurrent()) return { cancelled: true };
      assert(typeof intentId === "string" && /^[0-9a-f-]{36}$/i.test(intentId), "valid conversion intentId is required");
      return api.request("/account/complete-registration", { method: "POST", body: { intentId } });
    },
    async signOut({ isCurrent = () => true } = {}) {
      const session = await auth.getSession();
      if (!isCurrent()) return { cancelled: true };
      const deviceId = await deviceStorage.get();
      if (!isCurrent()) return { cancelled: true };
      if (session?.access_token && deviceId) {
        await api.request("/sessions/logout", { method: "POST", body: {} });
        if (!isCurrent()) return { cancelled: true };
      }
      await auth.signOut();
      await deviceStorage.set(null);
      return { cancelled: !isCurrent() };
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
    async getFamilyDeletions() {
      await requireSession();
      await ensureDevice();
      return api.request("/family/deletions");
    },
    async createProfile(displayName, baseRevision, level) {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles", {
        method: "POST",
        body: { displayName, baseRevision, ...(typeof level === "string" && level ? { level } : {}) }
      });
    },
    async deleteProfile(profileId, body, { isCurrent = () => true } = {}) {
      await requireSession();
      if (!isCurrent()) return { cancelled: true };
      await ensureDevice();
      if (!isCurrent()) return { cancelled: true };
      assert(typeof profileId === "string" && profileId.length > 0, "profileId is required");
      assert(body && typeof body === "object" && typeof body.deletionId === "string" && body.deletionId.length > 0, "deletionId is required");
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/delete", {
        method: "POST", body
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
    async getProfileCatalogue(profileId) {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/catalogue");
    },
    async getProfileCatalogueQuizzes(profileId) {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/catalogue/quizzes");
    },
    async getCuratorSession() {
      return curatorRequest("/curator/session");
    },
    async getCuratorContributions(filters = {}) {
      return curatorRequest("/curator/contributions", { filters });
    },
    async getCuratorContribution(submissionId) {
      return curatorRequest("/curator/contributions/" + encodeURIComponent(submissionId));
    },
    async submitCuratorContribution(input) {
      return curatorRequest("/curator/contributions", { method: "POST", body: input });
    },
    async reviewCuratorQuestion(submissionId, input) {
      return curatorRequest("/curator/contributions/" + encodeURIComponent(submissionId) + "/reviews", { method: "POST", body: input });
    },
    async publishCuratorContribution(submissionId, confirmation) {
      return curatorRequest("/curator/contributions/" + encodeURIComponent(submissionId) + "/publish", {
        method: "POST", body: { confirmation }
      });
    },
    async revokeCuratorAuthorization(quizId, quizVersion, input) {
      return curatorRequest("/curator/authorizations/" + encodeURIComponent(quizId) + "/" + encodeURIComponent(quizVersion) + "/revoke", {
        method: "POST", body: input
      });
    },
    async getCuratorAudit(filters = {}) {
      return curatorRequest("/curator/audit", { filters });
    },
    async getCuratorRegistrars() {
      return curatorRequest("/curator/registrars");
    },
    async registerCuratorRegistrar(input) {
      return curatorRequest("/curator/registrars", { method: "POST", body: input });
    },
    async setCuratorRegistrarPermission(registrarId, input) {
      return curatorRequest("/curator/registrars/" + encodeURIComponent(registrarId) + "/permissions", { method: "POST", body: input });
    },
    async setCuratorRegistrarStatus(registrarId, input) {
      return curatorRequest("/curator/registrars/" + encodeURIComponent(registrarId) + "/status", { method: "POST", body: input });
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
    async completeQuiz(profileId, completion) {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/completions", {
        method: "POST", body: completion
      });
    },
    async getAttempt(profileId, attemptId) {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/attempts/" + encodeURIComponent(attemptId));
    },
    async revokeAllDevices() {
      await requireSession();
      await ensureDevice();
      const result = await api.request("/sessions/revoke-all", { method: "POST", body: {} });
      await auth.signOut();
      await deviceStorage.set(null);
      return result;
    },
    async setProfilePin(profileId, body, { isCurrent = () => true } = {}) {
      await requireSession();
      if (!isCurrent()) return { cancelled: true };
      await ensureDevice();
      if (!isCurrent()) return { cancelled: true };
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/pin/set", { method: "POST", body });
    },
    async verifyProfilePin(profileId, pin, { isCurrent = () => true } = {}) {
      await requireSession();
      if (!isCurrent()) return { cancelled: true };
      await ensureDevice();
      if (!isCurrent()) return { cancelled: true };
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/pin/verify", { method: "POST", body: { pin } });
    },
    async removeProfilePin(profileId, body, { isCurrent = () => true } = {}) {
      await requireSession();
      if (!isCurrent()) return { cancelled: true };
      await ensureDevice();
      if (!isCurrent()) return { cancelled: true };
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/pin/remove", { method: "POST", body });
    },
    async getProfilePinDevice(profileId) {
      await requireSession();
      await ensureDevice();
      return api.request("/profiles/" + encodeURIComponent(profileId) + "/pin/device");
    },
    getRevisionKeyring,
    async resolveRevisionResource(profileId, request) {
      await requireSession();
      await ensureDevice();
      assert(typeof profileId === "string" && profileId.length > 0, "profileId is required");
      const result = await api.request("/profiles/" + encodeURIComponent(profileId) + "/revision-resources/resolve", {
        method: "POST", body: request
      });
      return { resolution: result.resolution, duplicate: result.duplicate === true };
    },
    async generateQuiz(options) {
      const { profileId, prompt, images, level, chapterId, generationId, revisionOf, signal, onProgress } = options;
      if (Object.hasOwn(options, "expectedQuestionCount")) {
        const error = new Error("expectedQuestionCount is no longer supported");
        error.code = "AI_QUESTION_COUNT_INVALID";
        error.status = 400;
        throw error;
      }
      await requireSession();
      await ensureDevice();
      assert(typeof profileId === "string" && profileId.length > 0, "profileId is required for quiz generation");
      if (config.ai.provider !== "server") {
        const error = new Error("Quiz generation is not configured yet");
        error.code = "AI_PROVIDER_NOT_CONFIGURED";
        throw error;
      }
      if (revisionOf && images !== undefined && (!Array.isArray(images) || images.length > 0)) {
        const error = new Error("revision reuse does not accept images");
        error.code = "AI_REVISION_SOURCE_INVALID";
        throw error;
      }
      // M168 — generationId porte l'idempotence durable de l'intention (registre serveur).
      const result = await api.request("/profiles/" + encodeURIComponent(profileId) + "/ai/quiz", {
        method: "POST",
        body: { prompt, ...(revisionOf ? { revisionOf } : { images }), level, chapterId, ...(typeof generationId === "string" && generationId ? { generationId } : {}) },
        signal
      });
      if (typeof onProgress === "function") onProgress("completed");
      return {
        quiz: result.quiz,
        generation: result.generation ?? null,
        documentRevision: result.documentRevision ?? result.generation?.documentRevision ?? null,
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
    async getAiMetrics(profileId) {
      await requireSession();
      await ensureDevice();
      assert(typeof profileId === "string" && profileId.length > 0, "profileId is required");
      const result = await api.request("/profiles/" + encodeURIComponent(profileId) + "/ai/metrics");
      return result.metrics ?? null;
    }
  });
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
