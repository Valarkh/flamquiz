import {
  IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_DIMENSION,
  MAX_SOURCE_DIMENSION,
  MAX_SOURCE_PIXELS,
  sanitizeImage
} from "../public/shared/image-sanitizer.js";
import { isValidQuizForStart } from "../../runtime/src/session-protocol.js";
import { isValidCompletedGeneration } from "../../runtime/src/claude-compat.js";
import { isProfileDeletedLocally } from "../../runtime/src/profile-deletion.js";
import {
  AI_GENERATION_CONTRACT_VERSION,
  aiQuestionCountLabel,
  hasValidAiQuestionCount
} from "../../runtime/src/ai-generation-contract.js";

export const NATIVE_PHOTO_PROMPT = "Les images montrent une leçon scolaire. Crée entre 1 et 8 questions à choix multiples simples, en français, fidèles uniquement à cette leçon, en adaptant leur nombre au contenu exploitable sans compléter artificiellement pour atteindre 8. Chaque question doit avoir 3 ou 4 choix distincts, une seule bonne réponse, une explication courte et une astuce. N’invente aucun fait absent de la leçon. Réponds seulement en JSON avec title, subject et questions.";
export const PHOTO_PENDING_PREFIX = "flamquiz.ai-pending.";

const DEFAULT_NOTICE = `JPEG, PNG ou WebP · ${MAX_IMAGE_BYTES / (1024 * 1024)} Mo maximum par image · ${MAX_SOURCE_DIMENSION} px par côté et ${MAX_SOURCE_PIXELS / 1000000} Mpx à la source · 1 à 3 photos · sortie JPEG limitée à ${MAX_IMAGE_DIMENSION} px.`;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

export function photoErrorMessage(error) {
  const code = error?.code;
  if (code === "PROFILE_DELETED") return "Ce profil a été supprimé par le parent. Aucune création ni donnée locale ne sera restaurée.";
  if (["image_rejected", "AI_IMAGE_INVALID", "AI_IMAGES_INVALID", "AI_IMAGE_TOO_LARGE"].includes(code)) {
    return "Une photo n’a pas pu être lue. Choisis une image JPEG, PNG ou WebP valide de moins de 4 Mo, puis retire les images invalides.";
  }
  if (code === "NETWORK_UNAVAILABLE" || error?.name === "AbortError" && !error?.code) {
    return "Pas de connexion internet. Aucune génération n’a été lancée. Tes photos restent seulement sur cet appareil ; réessaie au retour réseau.";
  }
  if (code === "AI_QUOTA_EXCEEDED") return "Tu as utilisé toutes les générations disponibles pour ce profil. Demande à un adulte pour la suite.";
  if (code === "AI_SOURCE_UNUSABLE") return "Je n’ai pas pu lire la leçon. Reprends une photo nette et bien éclairée. Aucun quota n’a été consommé.";
  if (["AI_RESPONSE_INVALID", "AI_QUIZ_INVALID", "SERVER_RESPONSE_INVALID", "AI_QUESTION_COUNT_INVALID"].includes(code)) {
    return "La réponse du service n’est pas valide pour le contrat de 1 à 8 questions. Aucun quiz n’a été accepté ; modifie les photos ou réessaie.";
  }
  if (["AI_GENERATION_IN_PROGRESS", "AI_GENERATION_OUTCOME_UNKNOWN", "AI_RECOVERY_PENDING"].includes(code)) {
    return "La création précédente est encore en vérification. Ne lance pas de double génération ; utilise « Vérifier la création » au retour réseau.";
  }
  if (code === "AI_PROVIDER_NOT_CONFIGURED") return "La création de quiz sera disponible après configuration du service IA.";
  if (["AI_PROVIDER_TIMEOUT", "AI_PROVIDER_UNAVAILABLE", "AI_PROVIDER_RATE_LIMITED"].includes(code) || Number(error?.status) >= 500) {
    return "Le service de création ne répond pas. Aucun quiz n’a été publié ; tu peux réessayer sans changer de profil.";
  }
  if (code === "AI_RECOVERY_STATE_INVALID" || code === "AI_RECOVERY_STORAGE_UNAVAILABLE") {
    return "La récupération locale de la création est illisible. Elle est conservée sans être écrasée ; demande à un adulte avant de recommencer.";
  }
  return "La création n’a pas abouti. Aucun résultat fictif n’est affiché ; tu peux modifier les photos ou réessayer.";
}

function isRetryable(error) {
  return error?.retryable === true || ["NETWORK_UNAVAILABLE", "AI_PROVIDER_TIMEOUT", "AI_PROVIDER_UNAVAILABLE", "AI_PROVIDER_RATE_LIMITED", "AI_GENERATION_IN_PROGRESS", "AI_GENERATION_OUTCOME_UNKNOWN", "AI_RECOVERY_PENDING"].includes(error?.code)
    || Number(error?.status) >= 500;
}

function validPending(value) {
  return value && typeof value === "object" && !Array.isArray(value)
    && typeof value.generationId === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(value.generationId)
    && typeof value.fingerprint === "string" && /^[a-f0-9]{64}$/i.test(value.fingerprint)
    && (value.contractVersion === undefined || value.contractVersion === AI_GENERATION_CONTRACT_VERSION);
}

export function createNativePhotoController({
  profile,
  familyId = null,
  runtime,
  bridge,
  storage = globalThis.localStorage,
  isCurrent = () => true,
  onChange = () => {},
  onQuizReady = () => {},
  onStartQuiz = () => {},
  onQuotaRefresh = () => {},
  onProfileDeleted = null,
  sanitizeImpl = sanitizeImage,
  isOnline = () => navigator.onLine !== false,
  prompt = NATIVE_PHOTO_PROMPT,
  createObjectUrl = file => URL.createObjectURL(file),
  revokeObjectUrl = url => URL.revokeObjectURL(url)
}) {
  if (!profile?.profileId || !runtime || !bridge) throw new TypeError("native photo controller requires profile, runtime and bridge");
  const pendingKey = PHOTO_PENDING_PREFIX + profile.profileId;
  function deletedLocally() {
    return familyId ? isProfileDeletedLocally(storage, familyId, profile.profileId) : false;
  }
  function deletedError() {
    const error = new Error("profile was deleted");
    error.code = "PROFILE_DELETED";
    return error;
  }
  const state = {
    items: [],
    status: "idle",
    message: "",
    quiz: null,
    busy: false,
    retryable: false,
    generationId: null,
    destroyed: false,
    selectionVersion: 0,
    operationVersion: 0,
    abortController: null,
    recoveryBusy: false
  };

  function emit() {
    if (!state.destroyed && isCurrent()) onChange();
  }

  function readPending() {
    const raw = storage?.getItem?.(pendingKey);
    if (!raw) return null;
    let value;
    try { value = JSON.parse(raw); } catch {
      const error = new Error("invalid pending generation");
      error.code = "AI_RECOVERY_STATE_INVALID";
      throw error;
    }
    if (!validPending(value)) {
      const error = new Error("invalid pending generation");
      error.code = "AI_RECOVERY_STATE_INVALID";
      throw error;
    }
    return value;
  }

  function clearPending() {
    try { storage?.removeItem?.(pendingKey); } catch {}
  }

  function revokeItem(item) {
    if (!item) return;
    try { revokeObjectUrl(item.url); } catch {}
  }

  function clearItems() {
    for (const item of state.items) revokeItem(item);
    state.items = [];
  }

  function operationCurrent(version) {
    return !state.destroyed && state.operationVersion === version && isCurrent();
  }

  function finishOperation(version) {
    if (!operationCurrent(version)) return;
    state.busy = false;
    state.recoveryBusy = false;
    state.abortController = null;
  }

  function setError(error, version = state.operationVersion) {
    if (!operationCurrent(version)) return false;
    state.status = "error";
    state.message = photoErrorMessage(error);
    state.retryable = isRetryable(error);
    state.busy = false;
    state.recoveryBusy = false;
    state.abortController = null;
    try { state.generationId = readPending()?.generationId || state.generationId; } catch {}
    emit();
    if (error?.code !== "PROFILE_DELETED") void onQuotaRefresh();
    return false;
  }

  function handleDeleted(version = state.operationVersion) {
    clearPending();
    clearItems();
    state.quiz = null;
    state.generationId = null;
    if (typeof onProfileDeleted === "function") {
      try { void Promise.resolve(onProfileDeleted(profile.profileId)).catch(() => {}); } catch {}
    }
    return setError(deletedError(), version);
  }

  async function validateSelection(version) {
    if (state.destroyed || version !== state.selectionVersion || !isCurrent()) return false;
    if (!state.items.length) {
      state.status = "idle";
      state.message = "";
      state.retryable = false;
      emit();
      return false;
    }
    state.status = "validating";
    state.message = "Validation des photos sur cet appareil…";
    emit();
    const results = await Promise.allSettled(state.items.map(item => sanitizeImpl(item.file)));
    if (deletedLocally()) {
      handleDeleted();
      return false;
    }
    if (state.destroyed || version !== state.selectionVersion || !isCurrent()) return false;
    let valid = true;
    results.forEach((result, index) => {
      const item = state.items[index];
      item.sanitized = result.status === "fulfilled" ? result.value : null;
      item.valid = result.status === "fulfilled";
      if (!item.valid) valid = false;
    });
    if (!valid) {
      for (const item of state.items) item.sanitized = null;
      state.status = "invalid";
      state.message = photoErrorMessage({ code: "image_rejected" });
      state.retryable = false;
      emit();
      return false;
    }
    state.status = "ready";
    state.message = `${state.items.length} photo${state.items.length > 1 ? "s" : ""} validée${state.items.length > 1 ? "s" : ""}. Tu peux lancer la création.`;
    state.retryable = false;
    emit();
    return true;
  }

  async function selectFiles(files) {
    if (deletedLocally()) return handleDeleted();
    if (state.destroyed || state.busy || !isCurrent()) return false;
    const incoming = Array.from(files || []);
    if (!incoming.length) return false;
    if (state.items.length + incoming.length > 3) {
      state.status = "invalid";
      state.message = "Trois photos maximum. Retire une photo avant d’en ajouter une autre.";
      state.retryable = false;
      emit();
      return false;
    }
    const version = ++state.selectionVersion;
    state.quiz = null;
    state.generationId = null;
    state.retryable = false;
    for (const file of incoming) {
      state.items.push({ file, url: createObjectUrl(file), sanitized: null, valid: false });
    }
    emit();
    return await validateSelection(version);
  }

  async function removeAt(index) {
    if (deletedLocally()) return handleDeleted();
    if (state.destroyed || state.busy || !Number.isInteger(index) || index < 0 || index >= state.items.length || !isCurrent()) return false;
    const version = ++state.selectionVersion;
    revokeItem(state.items[index]);
    state.items.splice(index, 1);
    state.quiz = null;
    state.generationId = null;
    state.retryable = false;
    emit();
    return await validateSelection(version);
  }

  async function generate() {
    if (deletedLocally()) return handleDeleted();
    if (state.destroyed || state.busy || !isCurrent()) return false;
    const version = ++state.operationVersion;
    const abortController = new AbortController();
    state.abortController = abortController;
    state.busy = true;
    state.quiz = null;
    state.retryable = false;
    emit();
    const valid = await validateSelection(state.selectionVersion);
    if (deletedLocally()) return handleDeleted(version);
    if (!operationCurrent(version)) return false;
    if (!valid) {
      finishOperation(version);
      emit();
      return false;
    }
    if (!isOnline()) return setError({ code: "NETWORK_UNAVAILABLE" }, version);
    state.status = "generating";
    state.message = "Création du quiz à partir de tes photos…";
    emit();
    try {
      const sample = bridge.use("sample");
      const generated = await sample.json(prompt, {
        images: state.items.map(item => item.sanitized),
        level: profile.level,
        signal: abortController.signal
      });
      if (deletedLocally()) return handleDeleted(version);
      if (!operationCurrent(version)) return false;
      if (!generated || generated.generationStatus !== "completed"
        || typeof generated.generationId !== "string" || !isValidQuizForStart(generated)
        || !hasValidAiQuestionCount(generated)) {
        const error = new Error("invalid native generation result");
        error.code = "SERVER_RESPONSE_INVALID";
        throw error;
      }
      const quiz = { ...generated, profileId: profile.profileId };
      clearItems();
      state.quiz = quiz;
      state.status = "success";
      const count = quiz.questions.length;
      state.message = `Quiz prêt : ${aiQuestionCountLabel(count)} validée${count > 1 ? "s" : ""} et enregistrée${count > 1 ? "s" : ""} pour ce profil.`;
      state.generationId = generated.generationId;
      state.retryable = false;
      finishOperation(version);
      emit();
      void onQuizReady(quiz);
      void onQuotaRefresh();
      return true;
    } catch (error) {
      if (error?.code === "PROFILE_DELETED" || deletedLocally()) return handleDeleted(version);
      return setError(error, version);
    }
  }

  async function recover() {
    if (deletedLocally()) return handleDeleted();
    if (state.destroyed || state.busy || !isCurrent()) return false;
    let pending;
    try { pending = readPending(); } catch (error) { return setError(error); }
    if (!pending) return false;
    state.generationId = pending.generationId;
    if (!isOnline()) {
      state.status = "offline";
      state.message = "Hors ligne · une création précédente attend sa vérification. Aucune nouvelle génération ne sera lancée automatiquement.";
      state.retryable = false;
      emit();
      return false;
    }
    const version = ++state.operationVersion;
    state.busy = true;
    state.recoveryBusy = true;
    state.status = "recovering";
    state.message = "Vérification de la création précédente auprès du serveur…";
    emit();
    try {
      const result = await runtime.getAiGeneration(profile.profileId, pending.generationId);
      if (deletedLocally()) return handleDeleted(version);
      if (!operationCurrent(version)) return false;
      const generation = result?.generation;
      const matches = generation?.generationId === pending.generationId;
      if (matches && generation.status === "completed" && hasValidAiQuestionCount(result.quiz)
        && isValidCompletedGeneration(result, pending.generationId, profile.profileId)) {
        clearPending();
        const quiz = { ...result.quiz, profileId: profile.profileId };
        clearItems();
        state.quiz = quiz;
        state.status = "success";
        state.message = `Ton quiz de ${aiQuestionCountLabel(quiz.questions.length)} a été récupéré et vérifié pour ce profil.`;
        state.retryable = false;
        finishOperation(version);
        emit();
        void onQuizReady(quiz);
        void onQuotaRefresh();
        return true;
      }
      if (matches && ["unusable_source", "failed_final"].includes(generation.status)) {
        clearPending();
        return setError({ code: generation.status === "unusable_source" ? "AI_SOURCE_UNUSABLE" : generation.providerCode || "AI_QUIZ_INVALID" }, version);
      }
      if (matches && generation.status === "failed_retryable") {
        const legacyIntent = pending.contractVersion !== AI_GENERATION_CONTRACT_VERSION;
        if (legacyIntent) {
          clearPending();
          state.generationId = null;
        }
        state.status = "error";
        state.message = legacyIntent
          ? "La création précédente a échoué. Réessaie pour créer une nouvelle intention sans double génération."
          : "La création précédente peut être réessayée. Sélectionne à nouveau les mêmes photos pour conserver le même identifiant et éviter un doublon.";
        state.retryable = true;
        finishOperation(version);
        emit();
        return false;
      }
      if (matches) {
        state.status = "recovering";
        state.message = "La création précédente est encore en cours ou son résultat est incertain. Aucune nouvelle génération ne sera lancée.";
        state.retryable = false;
        finishOperation(version);
        emit();
        return false;
      }
      const error = new Error("generation scope mismatch");
      error.code = "AI_RECOVERY_STATE_INVALID";
      return setError(error, version);
    } catch (error) {
      if (error?.code === "PROFILE_DELETED" || deletedLocally()) return handleDeleted(version);
      if (pending.contractVersion !== AI_GENERATION_CONTRACT_VERSION && error?.code === "AI_GENERATION_NOT_FOUND") {
        clearPending();
        state.generationId = null;
        return setError({ code: "AI_GENERATION_NOT_FOUND", retryable: true }, version);
      }
      return setError(error, version);
    }
  }

  function canGenerate() {
    return !deletedLocally() && !state.busy && state.items.length > 0 && state.items.every(item => item.valid && item.sanitized)
      && (state.status === "ready" || state.status === "error" && state.retryable);
  }

  function render() {
    const previews = state.items.map((item, index) => `<figure class="native-photo-preview" data-photo-preview="${index}">
      <img src="${escapeHtml(item.url)}" alt="Photo ${index + 1} de la leçon">
      <figcaption>Photo ${index + 1} · ${item.valid ? "validée" : state.status === "invalid" ? "invalide" : "validation en cours"}</figcaption>
      <button class="secondary" type="button" data-photo-remove="${index}" ${state.busy ? "disabled" : ""} aria-label="Retirer la photo ${index + 1}">Retirer</button>
    </figure>`).join("");
    const result = state.quiz ? `<section class="native-photo-result" data-photo-result data-quiz-id="${escapeHtml(state.quiz.quizId || state.quiz.id)}">
      <h3>Quiz prêt</h3>
      <p><strong>${escapeHtml(state.quiz.title)}</strong></p>
      <p>${aiQuestionCountLabel(state.quiz.questions.length)} · ${escapeHtml(state.quiz.subject || "Autres")} · résultat vérifié avant lancement.</p>
      <button class="primary" type="button" data-photo-start>Faire le quiz</button>
    </section>` : "";
    const recovery = state.generationId && !state.quiz ? `<button class="secondary" type="button" data-photo-recover ${state.busy ? "disabled" : ""}>Vérifier la création</button>` : "";
    const generateLabel = state.retryable ? "Réessayer" : state.status === "generating" ? "Création en cours…" : "Lancer la création";
    return `<section class="panel native-photo" data-photo-creation data-photo-state="${escapeHtml(state.status)}" data-photo-generation-id="${escapeHtml(state.generationId || "")}">
      <h2>Création par photo</h2>
      <p class="small muted">${escapeHtml(DEFAULT_NOTICE)}</p>
      <label>Photos de la leçon<input type="file" data-photo-input accept="${IMAGE_TYPES.join(",")}" multiple ${state.busy ? "disabled" : ""}></label>
      <div class="native-photo-previews" data-photo-previews>${previews}</div>
      <p class="status ${state.status === "error" || state.status === "invalid" ? "error" : state.status === "success" ? "success" : ""}" data-photo-status role="status">${escapeHtml(state.message || DEFAULT_NOTICE)}</p>
      <div class="actions">
        ${state.status !== "success" ? `<button class="primary" type="button" data-photo-generate ${canGenerate() ? "" : "disabled"}>${generateLabel}</button>` : ""}
        ${recovery}
      </div>
      ${result}
    </section>`;
  }

  function mount(root) {
    const input = root.querySelector("[data-photo-input]");
    if (!input) return;
    input.addEventListener("change", () => {
      const files = Array.from(input.files || []);
      input.value = "";
      void selectFiles(files);
    });
    root.querySelector("[data-photo-generate]")?.addEventListener("click", () => { void generate(); });
    root.querySelector("[data-photo-recover]")?.addEventListener("click", () => { void recover(); });
    root.querySelector("[data-photo-start]")?.addEventListener("click", () => {
      if (state.quiz && !state.destroyed && !deletedLocally() && isCurrent()) onStartQuiz(state.quiz);
    });
    for (const button of root.querySelectorAll("[data-photo-remove]")) {
      button.addEventListener("click", () => { void removeAt(Number(button.dataset.photoRemove)); });
    }
  }

  function destroy() {
    if (state.destroyed) return;
    state.destroyed = true;
    state.selectionVersion += 1;
    state.operationVersion += 1;
    state.abortController?.abort();
    state.abortController = null;
    clearItems();
    state.quiz = null;
  }

  function getState() {
    return {
      status: state.status,
      message: state.message,
      busy: state.busy,
      retryable: state.retryable,
      generationId: state.generationId,
      quiz: state.quiz,
      items: state.items.map(item => ({ ...item })),
      destroyed: state.destroyed
    };
  }

  return Object.freeze({ selectFiles, removeAt, generate, recover, render, mount, destroy, getState });
}
