import { OfflineQuizCompletionCore } from "../../prototype-local/m153-quiz-completion/src/offline-core.js";
import { M153Error } from "../../prototype-local/m153-quiz-completion/src/errors.js";
import { IndexedDBLocalStore } from "../../prototype-local/m153-l2/src/indexeddb-store.js";
import { isValidQuizForStart } from "./session-protocol.js";
import { isProfileDeletedLocally, readLocalProfileDeletion, purgeLocalProfile } from "./profile-deletion.js";
import {
  AI_GENERATION_CONTRACT_ID,
  AI_GENERATION_CONTRACT_VERSION,
  hasValidAiQuestionCount
} from "./ai-generation-contract.js";

export function isValidCompletedGeneration(result, expectedGenerationId, expectedProfileId) {
  const quiz = result?.quiz;
  const generation = result?.generation;
  const revision = result?.documentRevision ?? generation?.documentRevision;
  return Boolean(
    quiz && typeof quiz === "object" && !Array.isArray(quiz)
    && isValidQuizForStart(quiz)
    && hasValidAiQuestionCount(quiz)
    && generation && generation.status === "completed"
    && generation.generationId === expectedGenerationId
    && typeof quiz.id === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(quiz.id)
    && typeof quiz.quizId === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(quiz.quizId)
    && typeof quiz.quizVersion === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(quiz.quizVersion)
    && typeof generation.quizId === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(generation.quizId)
    && typeof generation.quizVersion === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(generation.quizVersion)
    && quiz.id === quiz.quizId
    && quiz.generationId === expectedGenerationId
    && generation.quizId === quiz.quizId
    && generation.quizVersion === quiz.quizVersion
    && Number.isSafeInteger(revision) && revision > 0
    && Number.isSafeInteger(generation.documentRevision)
    && generation.documentRevision === revision
    && (!quiz.profileId || quiz.profileId === expectedProfileId)
  );
}

function hashId(value) {
  let hash = 2166136261;
  for (const char of String(value)) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function safeIdentifier(value, fallback) {
  return typeof value === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(value) ? value : fallback;
}

function slugIdentifier(value) {
  const slug = String(value || "sans-chapitre")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9._:-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 128);
  return slug || "sans-chapitre";
}

async function imageBlobToDataUrl(image) {
  if (typeof image === "string" && /^data:image\/(?:jpeg|png|webp);base64,/i.test(image)) return image;
  if (!image || typeof image.arrayBuffer !== "function" || typeof image.type !== "string") {
    throw new TypeError("lesson image must be a JPEG, PNG or WebP Blob");
  }
  if (!["image/jpeg", "image/png", "image/webp"].includes(image.type)) {
    throw new TypeError("lesson image format is not supported");
  }
  const bytes = new Uint8Array(await image.arrayBuffer());
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return "data:" + image.type + ";base64," + btoa(binary);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizedRevisionOf(value) {
  if (value === undefined || value === null) return null;
  if (!value || typeof value !== "object" || Array.isArray(value)
    || !safeIdentifier(value.quizId, "") || !safeIdentifier(value.quizVersion, "")) {
    throw new TypeError("revisionOf requires a valid quizId and quizVersion");
  }
  return { quizId: value.quizId, quizVersion: value.quizVersion };
}

export function isValidRevisionQuiz(quiz, revisionOf) {
  const expectedScope = revisionOf.quizId.startsWith("catalogue-") ? "official" : "personal";
  return quiz?.quizType === "revision" && quiz.rev === true
    && quiz.revisionOf?.quizId === revisionOf.quizId
    && quiz.revisionOf?.quizVersion === revisionOf.quizVersion
    && quiz.revisionOf?.sourceScope === expectedScope
    && quiz.questions.every(question => question.contentClassification?.level === "SIMPLE"
      && question.media === undefined && question.interaction === undefined);
}

function canonicalDocumentContent(value) {
  const { best: _best, documentRevision: _documentRevision, generationStatus: _generationStatus, ...content } = value;
  const sort = item => {
    if (Array.isArray(item)) return item.map(sort);
    if (!item || typeof item !== "object") return item;
    return Object.fromEntries(Object.keys(item).sort().map(key => [key, sort(item[key])]));
  };
  return JSON.stringify(sort(content));
}

function hasRevisionResourceContract(value) {
  return value?.revisionResourceContractVersion !== undefined
    || value?.revisionLinks !== undefined || value?.revisionResource !== undefined;
}

function createWebCryptoHashPort() {
  return {
    async sha256(value) {
      const subtle = globalThis.crypto?.subtle;
      if (!subtle) throw new M153Error("CRYPTO_UNAVAILABLE", "Secure hashing is unavailable in this browser");
      const digest = await subtle.digest("SHA-256", new TextEncoder().encode(value));
      return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    }
  };
}

function createOperationId(prefix) {
  const crypto = globalThis.crypto;
  if (crypto && typeof crypto.randomUUID === "function") return prefix + "-" + crypto.randomUUID();
  if (crypto && typeof crypto.getRandomValues === "function") {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return prefix + "-" + Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  }
  throw new M153Error("CRYPTO_UNAVAILABLE", "Secure attempt identifiers are unavailable");
}

export function createClaudeCompatibility({
  runtime,
  familyId,
  profileId,
  pollIntervalMs = 5000,
  createLocalStore,
  hashPort = createWebCryptoHashPort(),
  onAiQuotaChange = null,
  onProfileDeleted = null
}) {
  if (!runtime || typeof runtime.generateQuiz !== "function") throw new TypeError("runtime is required");
  if (onAiQuotaChange !== null && typeof onAiQuotaChange !== "function") throw new TypeError("onAiQuotaChange must be a function");
  if (onProfileDeleted !== null && typeof onProfileDeleted !== "function") throw new TypeError("onProfileDeleted must be a function");
  if (typeof familyId !== "string" || !familyId) throw new TypeError("familyId is required");
  if (typeof profileId !== "string" || !profileId) throw new TypeError("profileId is required");

  function deletedLocally() {
    return isProfileDeletedLocally(globalThis.localStorage, familyId, profileId);
  }

  function assertProfileNotDeleted() {
    if (deletedLocally()) throw new M153Error("PROFILE_DELETED", "Profile was deleted by a parent");
  }

  let completionScope = null;

  async function handleDeleted(error) {
    if (error?.code !== "PROFILE_DELETED" && !deletedLocally()) return false;
    const deletion = readLocalProfileDeletion(globalThis.localStorage, familyId, profileId);
    if (deletion) {
      try {
        const deviceId = completionScope?.installationId || await runtime.getDeviceId?.();
        if (deviceId) await purgeLocalProfile({
          deletion,
          deviceId,
          localStorage: globalThis.localStorage,
          sessionStorage: globalThis.sessionStorage,
          indexedDB: globalThis.indexedDB
        });
      } catch {}
    }
    if (typeof onProfileDeleted === "function") {
      try { await onProfileDeleted(profileId); } catch {}
    }
    return true;
  }

  const revisions = new Map();
  let documentsLoaded = false;
  const subscriptions = new Set();
  let completionCorePromise = null;
  let completionStore = null;
  let disposed = false;
  let activeCompletionSyncs = 0;
  const closeCompletionStoreIfIdle = () => {
    if (disposed && activeCompletionSyncs === 0) completionStore?.close?.();
  };

  async function loadDocuments() {
    assertProfileNotDeleted();
    const response = await runtime.getProfileDocuments(profileId);
    assertProfileNotDeleted();
    const documents = response.documents || [];
    for (const document of documents) {
      revisions.set(document.id, Math.max(revisions.get(document.id) || 0, document.revision));
    }
    documentsLoaded = true;
    return documents;
  }

  const user = Object.freeze({ id: async () => familyId });

  async function prepareQuiz(quiz, documentId, { publish = true } = {}) {
    assertProfileNotDeleted();
    if (!quiz || typeof quiz !== "object" || !Array.isArray(quiz.questions) || quiz.questions.length === 0) {
      throw new TypeError("quiz questions are required");
    }
    const fallbackId = "practice-" + hashId(JSON.stringify(quiz.questions));
    const quizId = safeIdentifier(quiz.quizId, safeIdentifier(quiz.id, safeIdentifier(documentId, fallbackId)));
    const explicitChapter = quiz.chapitre || quiz.chapter || quiz.chapterId;
    const hasExplicitChapter = typeof explicitChapter === "string" && explicitChapter.trim().length > 0;
    const hasExistingVersion = typeof quiz.quizId === "string" && typeof quiz.quizVersion === "string";
    const chapterId = slugIdentifier(explicitChapter || quiz.subject || quiz.matiere);
    const questions = quiz.questions.map((question, index) => {
      const questionId = "q" + (index + 1);
      const choices = Array.isArray(question.choices) ? question.choices : [];
      if (choices.length < 2 || choices.length > 4) throw new TypeError("quiz choices are invalid");
      const answerIndex = Number.isInteger(question.answer) ? question.answer : Number(question.answer);
      if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= choices.length) {
        throw new TypeError("quiz answer index is invalid");
      }
      const choiceIds = Array.isArray(question.choiceIds)
        ? question.choiceIds
        : choices.map((_choice, choiceIndex) => questionId + "-c" + (choiceIndex + 1));
      if (choiceIds.length !== choices.length
        || choiceIds.some(id => typeof id !== "string" || !/^[A-Za-z0-9._:-]{1,128}$/.test(id))
        || new Set(choiceIds).size !== choiceIds.length) {
        throw new TypeError("quiz choice identifiers are invalid");
      }
      return {
        id: questionId,
        choices: choiceIds.map(id => ({ id })),
        correctChoiceId: choiceIds[answerIndex]
      };
    });
    if (!publish && hasExistingVersion) {
      return { quizId: quiz.quizId, quizVersion: quiz.quizVersion, chapterId, questions };
    }
    const metadata = {
      // For an existing immutable version, missing chapter metadata means "preserve the
      // server value", not "infer a new chapter from the subject".
      ...(hasExplicitChapter || !hasExistingVersion ? { chapterId } : {}),
      title: typeof quiz.title === "string" ? quiz.title : quizId,
      subject: typeof quiz.subject === "string" ? quiz.subject : typeof quiz.matiere === "string" ? quiz.matiere : "Autres",
      level: typeof quiz.level === "string" ? quiz.level : null,
      // M165 — identifiant stable de leçon pour les quiz d'entraînement (null sinon).
      lessonId: typeof quiz.lessonId === "string" && quiz.lessonId ? quiz.lessonId : null
    };
    const response = hasExistingVersion
      ? await runtime.updateQuizMetadata(profileId, quiz.quizId, { ...metadata, quizVersion: quiz.quizVersion })
      : await runtime.publishQuizVersion(profileId, {
          quizId,
          ...metadata,
          questions,
          quizType: quiz.train ? "training" : quiz.rev ? "revision" : quiz.bonus ? "bonus" : "photo",
          bonus: quiz.bonus === true
        });
    assertProfileNotDeleted();
    const published = response.quiz;
    if (!published || typeof published.quizId !== "string" || typeof published.quizVersion !== "string") {
      throw new M153Error("SERVER_RESPONSE_INVALID", "Quiz publication response is invalid");
    }
    quiz.quizId = published.quizId;
    quiz.quizVersion = published.quizVersion;
    return { quizId: published.quizId, quizVersion: published.quizVersion, chapterId: published.chapterId ?? chapterId, questions };
  }

  async function getCompletionCore() {
    if (!completionCorePromise) {
      completionCorePromise = (async () => {
        assertProfileNotDeleted();
        if (typeof runtime.getDeviceId !== "function") {
          throw new M153Error("DEVICE_REQUIRED", "This device is not enrolled");
        }
        const installationId = await runtime.getDeviceId();
        assertProfileNotDeleted();
        completionScope = { installationId, familyId, profileId };
        completionStore = createLocalStore
          ? createLocalStore({ scope: completionScope })
          : new IndexedDBLocalStore({ scope: completionScope });
        const server = {
          async restore() {
            assertProfileNotDeleted();
            const response = await runtime.getProfileSnapshot(profileId, "m153");
            assertProfileNotDeleted();
            return response.snapshot;
          },
          async send(input) {
            try {
              assertProfileNotDeleted();
              const response = await runtime.completeQuiz(profileId, input);
              assertProfileNotDeleted();
              return {
                ok: true,
                duplicate: response.duplicate === true,
                duplicateAttempt: response.duplicateAttempt === true,
                receipt: response.receipt,
                snapshot: response.snapshot
              };
            } catch (error) {
              await handleDeleted(error);
              if (error?.status === 409 && error.snapshot) {
                return {
                  ok: false,
                  code: error.code,
                  conflictId: error.conflictId,
                  snapshot: error.snapshot
                };
              }
              throw new M153Error(
                error?.code || "NETWORK_UNAVAILABLE",
                error?.message || "The completion service could not be reached",
                { retryable: error?.retryable === true }
              );
            }
          }
        };
        return new OfflineQuizCompletionCore({
          store: completionStore,
          server,
          hash: hashPort,
          scope: completionScope
        });
      })();
    }
    return await completionCorePromise;
  }

  async function syncPendingCompletions() {
    if (disposed) return { cancelled: true, acknowledged: [], conflicts: [] };
    activeCompletionSyncs += 1;
    try {
      assertProfileNotDeleted();
      const session = await runtime.getSession();
      if (disposed) return { cancelled: true, acknowledged: [], conflicts: [] };
      assertProfileNotDeleted();
      if (!session?.access_token) throw new M153Error("SESSION_REQUIRED", "Parent sign-in is required");
      const core = await getCompletionCore();
      if (disposed) return { cancelled: true, acknowledged: [], conflicts: [] };
      assertProfileNotDeleted();
      const result = await core.synchronize({ sessionToken: session.access_token, isCurrent: () => !disposed });
      assertProfileNotDeleted();
      return result;
    } catch (error) {
      await handleDeleted(error);
      throw error;
    } finally {
      activeCompletionSyncs -= 1;
      closeCompletionStoreIfIdle();
    }
  }

  async function completeQuiz(quiz, selectedIndexes) {
    assertProfileNotDeleted();
    const prepared = await prepareQuiz(quiz, quiz && quiz.id, { publish: !(quiz?.quizId && quiz?.quizVersion) });
    assertProfileNotDeleted();
    if (!Array.isArray(selectedIndexes) || selectedIndexes.length !== prepared.questions.length) {
      throw new M153Error("INVALID_ANSWERS", "Every quiz question must have one selected answer");
    }
    const answers = prepared.questions.map((question, index) => {
      const selected = selectedIndexes[index];
      if (!Number.isInteger(selected) || selected < 0 || selected >= question.choices.length) {
        throw new M153Error("INVALID_ANSWERS", "A selected answer is invalid");
      }
      return { questionId: question.id, choiceId: question.choices[selected].id };
    });
    const operationId = createOperationId("op");
    const attemptId = createOperationId("attempt");
    assertProfileNotDeleted();
    const core = await getCompletionCore();
    let local;
    try {
      local = await core.completeOffline({
        operationId,
        attemptId,
        quizId: prepared.quizId,
        quizVersion: prepared.quizVersion,
        answers
      });
      assertProfileNotDeleted();
    } catch (error) {
      await handleDeleted(error);
      throw error;
    }

    let sync = null;
    let syncError = null;
    try {
      sync = await syncPendingCompletions();
    } catch (error) {
      if (error?.code !== "NETWORK_UNAVAILABLE") throw error;
      syncError = error.code;
    }

    assertProfileNotDeleted();
    const state = await completionStore.read(completionScope, tx => clone(tx.state));
    assertProfileNotDeleted();
    const receipt = state.receipts[operationId] || null;
    const snapshot = state.cache;
    const history = snapshot?.data?.history?.find(entry => entry.attemptId === attemptId) || null;
    const reward = snapshot?.data?.rewardEvents?.find(entry => entry.attemptId === attemptId) || null;
    const remoteStatus = receipt ? "confirmed"
      : sync?.conflicts?.length || sync?.preserved?.length ? "conflict"
      : "pending";
    return {
      ...local,
      remoteStatus,
      operationId,
      attemptId,
      outcome: history ? {
        earnedPoints: history.earnedPoints,
        maxScore: history.maxScore,
        percent: history.percent,
        stars: reward?.stars ?? 0,
        newRecord: history.newRecord === true
      } : null,
      snapshot,
      sync,
      syncError
    };
  }

  // M168 — intention de génération durable : une même intention (même prompt + mêmes images)
  // conserve son generationId à travers les erreurs réseau et les rechargements, ce qui permet
  // au serveur de restituer le résultat sans nouvel appel fournisseur. Un contenu différent est
  // une nouvelle intention (nouveau generationId) : aucun conflit de clé n'est subi silencieusement.
  const pendingKey = "flamquiz.ai-pending." + profileId;
  function readPendingGeneration() {
    const storage = globalThis.localStorage;
    if (!storage || typeof storage.getItem !== "function") {
      throw new M153Error("AI_RECOVERY_STORAGE_UNAVAILABLE", "The saved generation intent cannot be read on this device");
    }
    let raw;
    try { raw = storage.getItem(pendingKey); }
    catch {
      throw new M153Error("AI_RECOVERY_STORAGE_UNAVAILABLE", "The saved generation intent could not be read; no new generation was started");
    }
    if (raw === null || raw === undefined) return null;
    let value;
    try {
      if (typeof raw !== "string" || !raw) throw new Error("empty recovery record");
      value = JSON.parse(raw);
    } catch {
      throw new M153Error("AI_RECOVERY_STATE_INVALID", "The saved generation intent is unreadable; it was preserved for recovery");
    }
    if (!value || typeof value !== "object" || Array.isArray(value)
      || typeof value.generationId !== "string" || !/^[A-Za-z0-9._:-]{1,128}$/.test(value.generationId)
      || typeof value.fingerprint !== "string" || !/^[a-f0-9]{64}$/i.test(value.fingerprint)
      || (value.contractVersion !== undefined && value.contractVersion !== AI_GENERATION_CONTRACT_VERSION)) {
      throw new M153Error("AI_RECOVERY_STATE_INVALID", "The saved generation intent is invalid; it was preserved for recovery");
    }
    return value;
  }


  function writePendingGeneration(value) {
    const storage = globalThis.localStorage;
    if (!storage || (value && typeof storage.setItem !== "function")
      || (!value && typeof storage.removeItem !== "function")) {
      if (value) throw new M153Error("AI_RECOVERY_STORAGE_UNAVAILABLE",
        "Durable generation recovery is unavailable on this device");
      return false;
    }
    try {
      if (value) storage.setItem(pendingKey, JSON.stringify(value));
      else storage.removeItem(pendingKey);
      return true;
    } catch {
      if (value) throw new M153Error("AI_RECOVERY_STORAGE_UNAVAILABLE",
        "The generation intent could not be saved for recovery");
      // A completed result remains valid if cleanup fails. Keeping the old key is safe:
      // the server returns the same completed generation on the next identical request.
      return false;
    }
  }

  const sample = Object.freeze({
    async json(prompt, options = {}) {
      assertProfileNotDeleted();
      if (typeof prompt !== "string" || !prompt.trim()) throw new TypeError("quiz prompt is required");
      const sourceImages = Array.isArray(options.images) ? options.images : [];
      const revisionOf = normalizedRevisionOf(options.revisionOf);
      if (revisionOf && sourceImages.length > 0) throw new TypeError("revision reuse does not accept images");
      const images = await Promise.all(sourceImages.map(imageBlobToDataUrl));
      assertProfileNotDeleted();
      const revisionFingerprint = revisionOf ? "\n" + JSON.stringify(revisionOf) : "";
      if (Object.hasOwn(options, "expectedQuestionCount")) {
        const error = new M153Error("AI_QUESTION_COUNT_INVALID", "expectedQuestionCount is no longer supported");
        error.status = 400;
        throw error;
      }
      const questionContractFingerprint = `\ncontractVersion:${AI_GENERATION_CONTRACT_VERSION}\ncontract:${AI_GENERATION_CONTRACT_ID}`;
      const fingerprint = await hashPort.sha256(prompt + "\n" + images.join("\n") + revisionFingerprint + questionContractFingerprint);
      let pending = readPendingGeneration();
      if (pending && pending.fingerprint !== fingerprint) {
        // Never overwrite an intent whose publication or quota outcome is uncertain.
        let previous;
        try {
          if (typeof runtime.getAiGeneration !== "function") throw new Error("recovery unavailable");
          previous = await runtime.getAiGeneration(profileId, pending.generationId);
        } catch (error) {
          if (error?.code === "AI_GENERATION_NOT_FOUND" && Number(error.status) === 404) {
            // Le 404 concerne précisément l'identifiant demandé dans cette requête.
            previous = { generation: { generationId: pending.generationId, status: "not_found" } };
          } else {
            throw new M153Error("AI_RECOVERY_PENDING", "A previous quiz generation still needs recovery; the saved intent was preserved");
          }
        }
        const previousStatus = previous?.generation?.status;
        const previousMatches = previous?.generation?.generationId === pending.generationId;
        if (pending.contractVersion !== AI_GENERATION_CONTRACT_VERSION && previousStatus !== "not_found") {
          throw new M153Error("AI_RECOVERY_PENDING", "A legacy generation intent requires explicit recovery before a new intent");
        }
        const previousResolved = previousMatches && (previousStatus === "not_found"
          || previousStatus === "unusable_source" || previousStatus === "failed_final"
          || previousStatus === "failed_retryable"
          || (previousStatus === "completed" && isValidCompletedGeneration(previous, pending.generationId, profileId)));
        if (!previousResolved) {
          throw new M153Error("AI_RECOVERY_PENDING", "A previous quiz generation is not yet resolved; its recovery intent was preserved");
        }
        if (!writePendingGeneration(null)) {
          throw new M153Error("AI_RECOVERY_STORAGE_UNAVAILABLE", "The previous generation intent could not be cleared safely");
        }
        pending = null;
      }
      assertProfileNotDeleted();
      if (!pending) {
        pending = {
          generationId: typeof options.generationId === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(options.generationId)
            ? options.generationId : createOperationId("gen"),
          fingerprint,
          contractVersion: AI_GENERATION_CONTRACT_VERSION,
          createdAt: new Date().toISOString(),
          ...(revisionOf ? { request: {
            prompt,
            revisionOf,
            level: typeof options.level === "string" ? options.level : null,
            chapterId: typeof options.chapterId === "string" ? options.chapterId : null
          } } : {})
        };
        writePendingGeneration(pending);
      }
      let generated;
      try {
        generated = await runtime.generateQuiz({
          profileId,
          prompt,
          images,
          level: options.level,
          chapterId: options.chapterId,
          ...(revisionOf ? { revisionOf } : {}),
          generationId: pending.generationId,
          signal: options.signal,
          onProgress: options.onText
        });
        assertProfileNotDeleted();
      } catch (error) {
        if (error?.code === "PROFILE_DELETED" || deletedLocally()) {
          writePendingGeneration(null);
          await handleDeleted(error);
          throw error;
        }
        // Échec définitif : l'intention est close. Erreur temporaire, réseau ou annulation :
        // le pending est conservé pour permettre récupération ou réessai de la même intention.
        const uncertainCodes = new Set([
          "AI_GENERATION_IN_PROGRESS", "AI_GENERATION_OUTCOME_UNKNOWN",
          "AI_GENERATION_RESULT_UNAVAILABLE", "NETWORK_UNAVAILABLE",
          "AI_RECOVERY_STORAGE_UNAVAILABLE", "AI_RECOVERY_PENDING"
        ]);
        const definitiveCodes = new Set([
          "AI_SOURCE_UNUSABLE", "AI_PROMPT_INVALID", "AI_IMAGE_INVALID",
          "AI_QUOTA_EXCEEDED", "AI_PROVIDER_NOT_CONFIGURED"
        ]);
        const keep = error?.retryable === true || uncertainCodes.has(error?.code)
          || error?.name === "AbortError" || Number(error?.status) >= 500
          || !error?.code || !definitiveCodes.has(error.code);
        if (!keep) writePendingGeneration(null);
        throw error;
      }
      // Un runtime historique peut retourner directement le quiz. Toute enveloppe de
      // génération doit cependant être complète avant suppression de l'intention durable.
      const hasGenerationEnvelope = generated && typeof generated === "object"
        && (Object.hasOwn(generated, "generation") || Object.hasOwn(generated, "documentRevision")
          || Object.hasOwn(generated, "quiz"));
      const isEnvelope = hasGenerationEnvelope && generated.quiz && typeof generated.quiz === "object"
        && !Array.isArray(generated.quiz);
      const quiz = isEnvelope ? generated.quiz : generated;
      if (hasGenerationEnvelope) {
        if (!isEnvelope || !isValidCompletedGeneration(generated, pending.generationId, profileId)) {
          throw new M153Error("SERVER_RESPONSE_INVALID",
            "Completed generation response is invalid or contradictory; recovery intent was preserved");
        }
      } else if (!quiz || typeof quiz !== "object" || Array.isArray(quiz)
        || !isValidQuizForStart(quiz) || !hasValidAiQuestionCount(quiz)
        || (quiz.profileId && quiz.profileId !== profileId)) {
        throw new M153Error("SERVER_RESPONSE_INVALID", "Generated quiz response is invalid; recovery intent was preserved");
      }
      if (revisionOf && !isValidRevisionQuiz(quiz, revisionOf)) {
        throw new M153Error("SERVER_RESPONSE_INVALID", "Generated revision does not match its source or SIMPLE contract; recovery intent was preserved");
      }
      if (deletedLocally()) {
        writePendingGeneration(null);
        const error = new M153Error("PROFILE_DELETED", "Profile was deleted by a parent");
        await handleDeleted(error);
        throw error;
      }
      if (generated?.quota && typeof onAiQuotaChange === "function") {
        try { onAiQuotaChange(generated.quota); } catch { }
      }
      writePendingGeneration(null);
      if (!hasGenerationEnvelope) return quiz;
      // M168 — documentRevision signale que le serveur a déjà publié ET persisté le document
      // affichable : le jeu ne doit ni re-mélanger ni re-storer ce quiz (pas de doublon).
      return {
        ...quiz,
        ...(generated.documentRevision !== null && generated.documentRevision !== undefined ? { documentRevision: generated.documentRevision } : {}),
        ...(generated.generation ? { generationId: generated.generation.generationId, generationStatus: generated.generation.status } : {})
      };
    },
    async getGeneration(generationId) {
      try {
        assertProfileNotDeleted();
        if (typeof runtime.getAiGeneration !== "function") throw new TypeError("generation recovery is not available");
        const result = await runtime.getAiGeneration(profileId, generationId);
        assertProfileNotDeleted();
        return result;
      } catch (error) {
        await handleDeleted(error);
        throw error;
      }
    },
    getPending() {
      const pending = readPendingGeneration();
      return pending ? clone(pending) : null;
    }
  });

  const db = Object.freeze({
    collection(path) {
      if (path !== "data/users/" + familyId) throw new Error("FAMILY_SCOPE_MISMATCH");
      return Object.freeze({
        doc(documentId) {
          if (typeof documentId !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(documentId)) {
            throw new TypeError("document id is invalid");
          }
          return Object.freeze({
            async set(data) {
              assertProfileNotDeleted();
              if (!data || typeof data !== "object" || String(data.id) !== documentId) {
                throw new TypeError("document payload id mismatch");
              }
              if (documentId.startsWith("catalogue-") || data.contentScope === "official"
                || (documentId !== "session-quiz" && typeof data.quizId === "string" && data.quizId.startsWith("catalogue-"))) {
                throw new M153Error("CATALOGUE_IDENTITY_RESERVED",
                  "Official catalogue content cannot be copied into a private profile document");
              }
              if (!documentsLoaded) await loadDocuments();
              let payload = clone(data);
              if (Array.isArray(data.questions) && documentId !== "etoiles") {
                if (data.generationId !== undefined) {
                  // Un quiz IA terminé est déjà publié et sa version est ancrée au registre.
                  // Vérifier cette identité avant de sauver best ; ne jamais republier sa version.
                  if (typeof data.generationId !== "string"
                    || !/^[A-Za-z0-9._:-]{1,128}$/.test(data.generationId)
                    || documentId !== data.quizId
                    || typeof runtime.getAiGeneration !== "function") {
                    throw new M153Error("AI_GENERATION_RESULT_UNAVAILABLE",
                      "The completed AI quiz identity cannot be verified before saving");
                  }
                  const completed = await runtime.getAiGeneration(profileId, data.generationId);
                  if (!isValidCompletedGeneration(completed, data.generationId, profileId)
                    || completed.quiz?.generationId !== data.generationId
                    || completed.quiz?.quizId !== data.quizId
                    || completed.quiz?.quizVersion !== data.quizVersion
                    || canonicalDocumentContent(data) !== canonicalDocumentContent(completed.quiz)) {
                    throw new M153Error("AI_GENERATION_RESULT_UNAVAILABLE",
                      "The completed AI quiz content changed; only its mutable best value may be saved");
                  }
                } else if (hasRevisionResourceContract(data)) {
                  const latest = (await loadDocuments()).find(item => item.id === documentId);
                  if (!latest || latest.payload?.quizId !== data.quizId
                    || latest.payload?.quizVersion !== data.quizVersion
                    || canonicalDocumentContent(data) !== canonicalDocumentContent(latest.payload)) {
                    throw new M153Error("REVISION_DOCUMENT_IMMUTABLE",
                      "The revision resource content changed; only its mutable best value may be saved");
                  }
                } else {
                  const published = await prepareQuiz(data, documentId);
                  payload = { ...payload, quizId: published.quizId, quizVersion: published.quizVersion };
                }
              }
              // Les métadonnées de transport ne font pas partie du document IA publié.
              if (typeof payload.generationId === "string") {
                delete payload.documentRevision;
                delete payload.generationStatus;
              }
              const baseRevision = revisions.get(documentId) || 0;
              assertProfileNotDeleted();
              try {
                const response = await runtime.putProfileDocument(profileId, documentId, payload, baseRevision);
                assertProfileNotDeleted();
                revisions.set(documentId, response.document.revision);
                return response;
              } catch (error) {
                await handleDeleted(error);
                if (error?.code === "DOCUMENT_REVISION_CONFLICT") {
                  const latest = (await loadDocuments()).find(item => item.id === documentId);
                  error.remoteDocument = latest ? clone(latest.payload) : null;
                }
                throw error;
              }
            },
            async get() {
              const latest = (await loadDocuments()).find(item => item.id === documentId);
              return latest ? clone(latest.payload) : null;
            }
          });
        },
        onSnapshot(callback, onError = () => {}) {
          if (typeof callback !== "function") throw new TypeError("snapshot callback is required");
          let active = true;
          let timer = null;
          const poll = async () => {
            if (!active) return;
            try {
              const documents = await loadDocuments();
              if (!active) return;
              // M165.1 — la projection pédagogique certifiée serveur accompagne le snapshot ;
              // hors ligne, le jeu conserve la dernière projection synchronisée.
              let progression = null;
              try {
                const snapshotResponse = await runtime.getProfileSnapshot(profileId, "m153");
                progression = snapshotResponse?.snapshot?.data?.progression ?? null;
              } catch (error) {
                if (error?.code === "PROFILE_DELETED") throw error;
              }
              assertProfileNotDeleted();
              if (!active) return;
              callback({
                docs: documents.map(item => ({
                  id: item.id,
                  data: () => clone(item.payload)
                })),
                metadata: { fromCache: false, hasPendingWrites: false },
                ...(progression ? { progression } : {})
              });
            } catch (error) {
              await handleDeleted(error);
              if (active) onError(error);
            } finally {
              if (active) timer = setTimeout(poll, pollIntervalMs);
            }
          };
          const unsubscribe = () => {
            active = false;
            if (timer !== null) clearTimeout(timer);
            subscriptions.delete(unsubscribe);
          };
          subscriptions.add(unsubscribe);
          void poll();
          return unsubscribe;
        }
      });
    }
  });

  const onOnline = () => { if (!disposed) void syncPendingCompletions().catch(() => {}); };
  if (typeof globalThis.addEventListener === "function") globalThis.addEventListener("online", onOnline);

  return Object.freeze({
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const unsubscribe of [...subscriptions]) unsubscribe();
      if (typeof globalThis.removeEventListener === "function") globalThis.removeEventListener("online", onOnline);
      closeCompletionStoreIfIdle();
    },
    async completeQuiz(quiz, selectedIndexes) {
      try { return await completeQuiz(quiz, selectedIndexes); }
      catch (error) {
        await handleDeleted(error);
        throw error;
      }
    },
    syncPendingCompletions,
    isProfileDeleted() { return deletedLocally(); },
    use(name) {
      if (name === "sample") return sample;
      if (name === "db") return db;
      if (name === "user") return user;
      throw new Error("Unsupported legacy runtime resource: " + String(name));
    }
  });
}
