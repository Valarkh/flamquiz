import { createClient } from "@supabase/supabase-js";
import { scrypt } from "@noble/hashes/scrypt";
import { createBrowserDeviceStorage, createBrowserAuthStorage, createFlamQuizRuntime, createClaudeCompatibility, loadRuntimeConfig, createPinClient, createBrowserPinStorage } from "../../runtime/src/index.js";
import { createQuizSessionStore } from "../../runtime/src/quiz-session.js";
import { isValidCompletedGeneration } from "../../runtime/src/claude-compat.js";
import { verifyRevisionResolution } from "../../runtime/src/revision-offline.js";
import { isValidRevisionResourceRequest, revisionResourceRequestKey } from "../../runtime/src/revision-contract.js";
import { createSessionMessage, acceptParentSessionMessage, parseSessionMessage, isValidSessionState, isValidQuizForStart, SESSION_MESSAGE_TYPES, startVersionForQuiz } from "../../runtime/src/session-protocol.js";
import { getNearTransferCheck, resolveAnswerFeedback } from "../../runtime/src/pedagogical-feedback.js";
import { resolveSnapshotApplication, validateServerSnapshot } from "../../runtime/src/snapshot-guard.js";
import { validateCertifiedProgression, readCertifiedProjection, writeCertifiedProjection, normalizeQuizDocuments, groupQuizzesBySubject, readNativeQuizCache, writeNativeQuizCache, normalizeCatalogueResponse, normalizeCatalogueQuizzesResponse, readNativeCatalogueCache, writeNativeCatalogueCache, isOfficialCatalogueQuiz, findAuthorizedOfficialQuiz, restoreAuthorizedOfficialSession } from "./native-home.js";
import { buildCatalogueNavigationModel, resolveCatalogueLessonQuizzes } from "./catalogue-roadmap-primitives.js";
import { mountNativeCatalogueNavigation } from "./catalogue-navigation-controller.js";
import { mountCurator } from "./curator.js";
import {
  readCachedRevisionResolution, writeCachedRevisionResolution, removeCachedRevisionResolution,
  readPendingRevision, writePendingRevision, clearPendingRevision
} from "./revision-cache.js";
import { createRevisionKeyringController } from "./revision-keyring-controller.js";
import { PROFILE_DELETION_CONFIRMATION, reconcileFamilyDeletions, listLocalProfileDeletions, isProfileDeletedLocally, hasMalformedLocalProfileDeletions } from "../../runtime/src/profile-deletion.js";
import { writeFamilyCache, removeFamilyCache, resolveFamilyRefresh, createFamilyRefreshScheduler, applyFamilyDeletionsToSnapshot, purgeFamilyCacheDeletions, familyDeletionRevision } from "./family-cache.js";
import { createNativePhotoController } from "./native-photo.js";
import { AI_GENERATION_CONTRACT_VERSION } from "../../runtime/src/ai-generation-contract.js";
import { registerOfflineShell } from "./offline-shell.js";
import "./styles.css";

const app = document.querySelector("#app");
const state = {
  runtime: null, familySnapshot: null, selectedProfileId: null, busy: false,
  parentEmail: null, activeProfileId: null, pinClients: new Map(),
  quizSession: null, currentQuizState: null, activeBridge: null,
  sessionListener: null, lastSessionSaveJson: "",
  sessionClearPromise: null, sessionClearError: null, profileFlowGeneration: 0,
  access: null, conversionIntentId: null, native: null, curatorCleanup: null,
  revisionKeyrings: null, lastReconciliation: null, familyFromCache: false, offlineSession: false
};

function familyProfiles(snapshot = state.familySnapshot) {
  const familyId = snapshot?.scope?.familyId || snapshot?.data?.familyId;
  return (snapshot?.data?.profiles || []).filter(profile =>
    !isProfileDeletedLocally(localStorage, familyId, profile.profileId));
}

function removeDeletedProfileNodes(familyId) {
  const deleted = new Set(listLocalProfileDeletions(localStorage, familyId).map(deletion => deletion.profileId));
  for (const button of app.querySelectorAll("[data-delete-profile], [data-profile-choice]")) {
    const profileId = button.dataset.deleteProfile || button.dataset.profileChoice;
    if (!deleted.has(profileId)) continue;
    if (button.dataset.deleteProfile) button.closest(".profile-item")?.remove();
    else button.remove();
  }
}

function activeFamilyId() {
  return state.familySnapshot?.scope?.familyId || state.familySnapshot?.data?.familyId || null;
}

function profileDeleted(profileId, familyId = activeFamilyId()) {
  return Boolean(familyId && profileId && isProfileDeletedLocally(localStorage, familyId, profileId));
}

function assertProfileNotDeleted(profileId, familyId = activeFamilyId()) {
  if (!profileDeleted(profileId, familyId)) return;
  const error = new Error("profile was deleted by a parent");
  error.code = "PROFILE_DELETED";
  throw error;
}

function isNetworkFailure(error) {
  return error?.code === "NETWORK_UNAVAILABLE" || error?.name === "AuthRetryableFetchError" || error?.status === 0;
}

async function getSessionAllowOffline() {
  try {
    return { session: await state.runtime.getSession(), offline: false };
  } catch (error) {
    if (!isNetworkFailure(error)) throw error;
    const session = await state.runtime.getOfflineSession();
    if (!session?.access_token || !session?.user?.id) throw error;
    return { session, offline: true };
  }
}

async function persistFamilySnapshot(snapshot, access) {
  try {
    const { session } = await getSessionAllowOffline();
    if (!session?.user?.id || !snapshot || !access) return false;
    const familyId = snapshot.scope?.familyId || snapshot.data?.familyId;
    const safeSnapshot = await applyFamilyDeletionsToSnapshot(snapshot, listLocalProfileDeletions(localStorage, familyId));
    return await writeFamilyCache(localStorage, session.user.id, safeSnapshot, access);
  } catch {
    return false;
  }
}

async function setFamilySnapshot(snapshot) {
  if (!state.access) state.access = { kind: "adult", state: "adult_finalized" };
  const familyId = snapshot?.scope?.familyId || snapshot?.data?.familyId;
  const safeSnapshot = await applyFamilyDeletionsToSnapshot(
    snapshot,
    listLocalProfileDeletions(localStorage, familyId)
  );
  state.familySnapshot = safeSnapshot;
  state.familyFromCache = false;
  void persistFamilySnapshot(safeSnapshot, state.access);
  return safeSnapshot;
}

function familyOfflineNotice() {
  const label = navigator.onLine === false ? "Hors ligne" : "Connexion indisponible";
  return `<p class="status" data-family-offline>${label} · copie familiale locale non revalidée. Les modifications serveur distantes resteront prioritaires au retour réseau.</p>`;
}

async function restoreFamilyCache(error) {
  if (!isNetworkFailure(error)) return false;
  const { session, offline } = await getSessionAllowOffline();
  if (!session?.user?.id) return false;
  const cached = await purgeFamilyCacheDeletions(localStorage, session.user.id);
  if (!cached) return false;
  const decision = resolveSnapshotApplication(state.familySnapshot, cached.snapshot);
  if (decision.reason === "conflict") {
    renderAuth("La copie familiale locale est en conflit. Reconnecte-toi pour la revalider.");
    return true;
  }
  if (decision.apply) {
    state.familySnapshot = cached.snapshot;
    state.access = cached.access;
  }
  state.familyFromCache = true;
  state.offlineSession = offline;
  state.parentEmail = state.parentEmail || session.user?.email || null;
  if (state.access?.kind === "guest") renderGuest();
  else renderFamily();
  return true;
}

const CONVERSION_INTENT_KEY = "flamquiz.guest-conversion-intent.v1";
const SESSION_CLEAR_ERROR_MESSAGE = "La fin du quiz n’a pas pu être synchronisée. Réessaie depuis le sélecteur de profil.";

function storedConversionIntent() {
  try { return localStorage.getItem(CONVERSION_INTENT_KEY); } catch { return null; }
}

function storeConversionIntent(intentId) {
  state.conversionIntentId = intentId;
  try {
    if (intentId) localStorage.setItem(CONVERSION_INTENT_KEY, intentId);
    else localStorage.removeItem(CONVERSION_INTENT_KEY);
  } catch { }
}

function escapeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function status(message = "", kind = "") {
  const node = app.querySelector("[data-status]");
  if (!node) return;
  node.textContent = message;
  node.className = "status" + (kind ? " " + kind : "");
}

function shell(content) {
  if (state.curatorCleanup) {
    state.curatorCleanup();
    state.curatorCleanup = null;
  }
  app.innerHTML = content;
  app.classList.toggle("native-app", Boolean(app.querySelector(".game-shell")));
  app.classList.toggle("curator-app", Boolean(app.querySelector("#curator-root")));
}

function aiQuotaPanel() {
  return `<div class="panel" data-ai-quota hidden>
    <p>Crédits de découverte : <strong data-ai-quota-balance></strong></p>
    <p class="small muted" data-ai-quota-pending></p>
  </div>`;
}

function updateAiQuotaPanel(quota) {
  for (const panel of app.querySelectorAll("[data-ai-quota]")) {
    if (quota?.kind !== "guest_total") {
      panel.hidden = true;
      continue;
    }
    panel.hidden = false;
    panel.querySelector("[data-ai-quota-balance]").textContent = `${quota.availableUnits} / ${quota.grantedUnits} générations disponibles`;
    const transfer = quota.transfer?.state === "transferred" ? " Solde conservé lors du rattachement." : "";
    panel.querySelector("[data-ai-quota-pending]").textContent = quota.generationInProgress
      ? "Une création est en cours ou attend sa réconciliation."
      : `${quota.debitedUnits} génération(s) publiée(s).${transfer}`;
  }
}

async function refreshAiQuota(profileId) {
  try {
    const quota = await state.runtime.getAiQuota(profileId);
    if (profileDeleted(profileId)) {
      await handleProfileDeleted(profileId);
      return;
    }
    updateAiQuotaPanel(quota);
  } catch (error) {
    if (profileDeleted(profileId) || error?.code === "PROFILE_DELETED") await handleProfileDeleted(profileId);
    else updateAiQuotaPanel(null);
  }
}

function brand() {
  return `<header class="brand">
    <img class="logo" src="/illustrations/logo.webp" alt="">
    <h1>Flam’Quiz</h1>
    <p class="subtitle">Les révisions deviennent un jeu d’enfant.</p>
  </header>`;
}

function errorMessage(error) {
  const known = {
    SESSION_REQUIRED: "Reconnecte-toi avec le compte du parent.",
    FAMILY_NOT_FOUND: "Aucune famille n’est encore configurée.",
    FAMILY_ALREADY_EXISTS: "Cette famille existe déjà.",
    DEVICE_REVOKED: "Cet appareil n’est plus autorisé. Reconnecte le compte parent.",
    NETWORK_UNAVAILABLE: "Connexion impossible. Vérifie internet puis réessaie.",
    AI_PROVIDER_NOT_CONFIGURED: "La création de quiz sera disponible après configuration du service IA.",
    AI_QUOTA_EXCEEDED: "Tu as utilisé toutes les créations de découverte. Demande à un adulte pour la suite.",
    AI_GENERATION_IN_PROGRESS: "Une création est en cours ou attend sa réconciliation. Réessaie après sa résolution.",
    PIN_INCORRECT: "Code incorrect. Réessaie.",
    PIN_LOCKED: "Trop d’essais. Patiente avant de réessayer.",
    PIN_ONLINE_REQUIRED: "Une connexion est nécessaire pour ouvrir ce profil.",
    PIN_POLICY_INVALID: "Le code doit contenir 4 à 6 chiffres.",
    PIN_CONFIRMATION_MISMATCH: "Les deux codes ne correspondent pas.",
    PIN_CURRENT_REQUIRED: "Le code actuel est nécessaire.",
    PIN_REVISION_CONFLICT: "Le profil a changé sur un autre appareil. Recharge puis réessaie.",
    REAUTH_FAILED: "Mot de passe parental incorrect.",
    PIN_CONFIRMATION_REQUIRED: "Confirmation parentale requise.",
    GUEST_DEVICE_LIMIT: "L’espace invité est déjà associé à un appareil. Retrouve cet appareil pour terminer le rattachement.",
    EMAIL_EXISTS: "Cette adresse est déjà utilisée. Aucun compte n’a été fusionné.",
    EMAIL_CONFIRMATION_PROOF_REQUIRED: "La confirmation réelle de l’e-mail est requise avant l’ouverture des fonctions parentales.",
    CONVERSION_INTENT_CONFLICT: "Cette demande de rattachement ne correspond plus à son intention d’origine.",
    CONVERSION_ALREADY_PENDING: "Un rattachement est déjà en attente.",
    GUEST_CONVERSION_REQUIRED: "Le rattachement invité nécessite une confirmation e-mail vérifiée.",
    ADULT_REQUIRED: "Cette fonction est réservée à un compte adulte finalisé.",
    GUEST_MANAGEMENT_FORBIDDEN: "La gestion parentale n’est pas disponible en mode invité.",
    PROFILE_DELETED: "Ce profil a été supprimé par le parent.",
    PROFILE_NOT_FOUND: "Ce profil n’existe plus.",
    PROFILE_ALREADY_DELETED: "Ce profil a déjà été supprimé. La liste est actualisée.",
    PROFILE_CONFIRMATION_REQUIRED: "La confirmation explicite de suppression est requise.",
    PROFILE_CONFIRMATION_MISMATCH: "Le nom saisi ne correspond pas au profil sélectionné.",
    PROFILE_OPERATION_IN_PROGRESS: "Une opération est encore en cours sur ce profil. Réessaie après sa résolution.",
    PROFILE_SHARED_CONTENT_PRESENT: "Ce profil alimente un contenu éditorial partagé. Une revue distincte est requise avant suppression.",
    PROFILE_DELETION_FAILED: "La suppression n’a pas abouti. Aucune suppression partielle n’a été validée ; réessaie.",
    DELETION_ID_CONFLICT: "Cette demande de suppression a déjà été utilisée pour une autre opération.",
    FAMILY_REVISION_CONFLICT: "La liste des profils a changé sur un autre appareil. Recharge puis réessaie."
  };
  return known[error?.code] || "Une difficulté est survenue. Réessaie ou demande à un adulte.";
}

function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

function bytesToHex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

// Port scrypt navigateur : bibliothèque éprouvée (@noble/hashes), paramètres alignés sur le backend.
async function browserScryptPort(pin, saltHex) {
  const derived = scrypt(String(pin), hexToBytes(saltHex), { N: 16384, r: 8, p: 1, dklen: 64, maxmem: 64 * 1024 * 1024 });
  return bytesToHex(derived);
}

function pinClientFor(profileId) {
  if (!state.pinClients.has(profileId)) {
    state.pinClients.set(profileId, createPinClient({
      runtime: state.runtime,
      profileId,
      storage: createBrowserPinStorage(),
      scryptPort: browserScryptPort
    }));
  }
  return state.pinClients.get(profileId);
}

async function profileBaseRevision(profileId) {
  const response = await state.runtime.getProfileSnapshot(profileId);
  return response.snapshot.revision;
}

function deactivateDeletedProfile(profileId) {
  state.pinClients.delete(profileId);
  if (state.activeProfileId !== profileId) return;
  state.profileFlowGeneration += 1;
  if (state.native) state.native.destroyed = true;
  detachSessionListener();
  state.activeBridge?.dispose?.();
  state.activeBridge = null;
  delete window.__FLAMQUIZ_COMPAT__;
  for (const frame of app.querySelectorAll("iframe")) frame.remove();
  state.activeProfileId = null;
  state.quizSession = null;
  state.currentQuizState = null;
  state.lastSessionSaveJson = "";
}

async function reconcileDeletedProfiles(familyId) {
  if (!familyId) return null;
  let report = {
    status: "cleaned",
    familyId,
    deletions: [],
    removed: { webStorage: 0, indexedDB: 0 },
    failures: []
  };
  try {
    const deviceId = await state.runtime.getDeviceId();
    report = await reconcileFamilyDeletions({
      runtime: state.runtime,
      familyId,
      deviceId,
      onProfileDeleted: deletion => deactivateDeletedProfile(deletion.profileId),
      localStorage,
      sessionStorage,
      indexedDB
    });
  } catch (error) {
    report = {
      ...report,
      status: "local_incomplete",
      failures: [{ area: "server", reason: String(error?.code || "RECONCILIATION_UNAVAILABLE") }]
    };
  }
  const failures = [...report.failures];
  try {
    if (hasMalformedLocalProfileDeletions(localStorage, familyId)) {
      failures.push({ area: "deletionCache", reason: "malformed_record" });
    }
    const deletions = listLocalProfileDeletions(localStorage, familyId);
    if (activeFamilyId() === familyId && state.familySnapshot) {
      state.familySnapshot = await applyFamilyDeletionsToSnapshot(state.familySnapshot, deletions);
    }
    const { session } = await getSessionAllowOffline();
    if (session?.user?.id) {
      if (failures.some(failure => failure.area === "deletionCache")) removeFamilyCache(localStorage, session.user.id);
      else await purgeFamilyCacheDeletions(localStorage, session.user.id);
    }
  } catch (error) {
    failures.push({ area: "familyCache", reason: String(error?.code || "CACHE_RECONCILIATION_FAILED") });
  }
  state.lastReconciliation = {
    ...report,
    status: failures.length > 0 ? "local_incomplete" : "cleaned",
    failures
  };
  return state.lastReconciliation;
}

async function handleProfileDeleted(profileId = null) {
  const familyId = activeFamilyId();
  if (profileDeleted(profileId, familyId)) deactivateDeletedProfile(profileId);
  const report = await reconcileDeletedProfiles(familyId);
  if (profileDeleted(profileId, familyId)) deactivateDeletedProfile(profileId);
  return report;
}

async function stopNativeIfDeleted(native) {
  const profileId = native?.profile?.profileId;
  if (!profileDeleted(profileId)) return false;
  await handleProfileDeleted(profileId);
  return true;
}

async function refreshFamily({ isCurrent = () => true, preserveCacheOnStale = false } = {}) {
  const generation = state.profileFlowGeneration;
  const current = () => generation === state.profileFlowGeneration && isCurrent();
  const response = await state.runtime.getFamilySnapshot();
  if (!current()) return null;
  const familyId = response.snapshot?.scope?.familyId || response.snapshot?.data?.familyId;
  await reconcileDeletedProfiles(familyId);
  if (!current()) return null;
  const deletions = listLocalProfileDeletions(localStorage, familyId);
  const deletionRevision = familyDeletionRevision(deletions, familyId);
  const currentSnapshot = await applyFamilyDeletionsToSnapshot(state.familySnapshot, deletions);
  if (!current()) return null;
  const responseSnapshot = await applyFamilyDeletionsToSnapshot(response.snapshot, deletions);
  if (!current()) return null;
  const outcome = resolveFamilyRefresh({
    snapshot: currentSnapshot,
    access: state.access,
    familyFromCache: state.familyFromCache,
    response: { ...response, snapshot: responseSnapshot },
    preserveCacheOnStale,
    deletionRevision
  });
  if (!current()) return null;
  state.access = outcome.access;
  state.familySnapshot = outcome.snapshot;
  state.familyFromCache = outcome.familyFromCache;
  if (outcome.persist) void persistFamilySnapshot(state.familySnapshot, state.access);
  if (outcome.error) throw outcome.error;
  return state.familySnapshot;
}

const scheduleFamilyRefresh = createFamilyRefreshScheduler(async () => {
  const generation = state.profileFlowGeneration;
  const activeProfileId = state.activeProfileId;
  const preserveCacheOnStale = state.familyFromCache;
  const screen = app.querySelector("[data-screen]")?.getAttribute("data-screen") || null;
  if (!state.runtime || !state.familySnapshot) return null;
  try {
    const refreshed = await refreshFamily({
      preserveCacheOnStale,
      isCurrent: () => generation === state.profileFlowGeneration
    });
    const snapshot = refreshed || state.familySnapshot;
    if (!snapshot) return null;
    const currentScreen = app.querySelector("[data-screen]")?.getAttribute("data-screen") || null;
    removeDeletedProfileNodes(activeFamilyId());
    const profiles = familyProfiles(snapshot);
    const activeDeleted = activeProfileId && !profiles.some(profile => profile.profileId === activeProfileId);
    if (activeDeleted && screen === "child-space" && currentScreen === screen
      && (state.activeProfileId === null || state.activeProfileId === activeProfileId)) {
      deactivateDeletedProfile(activeProfileId);
      const incomplete = state.lastReconciliation?.status === "local_incomplete";
      renderProfilePicker(incomplete
        ? "Ce profil a été supprimé. Son nettoyage local devra être réessayé à la prochaine synchronisation."
        : "Ce profil a été supprimé par le parent. Les données locales associées ont été retirées.");
      return snapshot;
    }
    return snapshot;
  } catch (error) {
    if (generation === state.profileFlowGeneration && !isNetworkFailure(error)) {
      status(errorMessage(error), "error");
    }
    return null;
  }
});

function renderAuth(message = "") {
  shell(`${brand()}
    <section class="panel">
      <h2>Bienvenue !</h2>
      <p class="muted">L’accès familial est géré par le parent. Les enfants n’ont pas besoin de créer un compte.</p>
      <form class="form" id="auth-form">
        <label>Adresse e-mail<input name="email" type="email" autocomplete="username" required maxlength="254"></label>
        <label>Mot de passe<input name="password" type="password" autocomplete="current-password" required maxlength="256"></label>
        <button class="primary" type="submit" id="auth-submit">Se connecter</button>
      </form>
      <div class="actions">
        <button class="secondary" id="create-account" type="button">Créer le compte parent</button>
        <button class="secondary" id="guest-start" type="button">Découvrir sans compte</button>
        <button class="link-button" id="forgot-password" type="button">Mot de passe oublié ?</button>
      </div>
      <p class="status" data-status role="status">${escapeText(message)}</p>
    </section>`);
  app.querySelector("#auth-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (state.busy) return;
    state.busy = true;
    const button = app.querySelector("#auth-submit");
    button.disabled = true;
    status("Connexion en cours…");
    const data = new FormData(event.currentTarget);
    try {
      state.parentEmail = String(data.get("email"));
      await state.runtime.signIn(state.parentEmail, String(data.get("password")));
      await loadFamily();
    } catch (error) {
      status(errorMessage(error), "error");
    } finally {
      state.busy = false;
      const current = app.querySelector("#auth-submit");
      if (current) current.disabled = false;
    }
  });
  app.querySelector("#create-account").addEventListener("click", () => renderSignUp());
  app.querySelector("#guest-start").addEventListener("click", async () => {
    const button = app.querySelector("#guest-start");
    button.disabled = true;
    status("Création de l’espace découverte…");
    try {
      storeConversionIntent(null);
      await state.runtime.signInAnonymously();
      state.access = { kind: "guest", state: "guest_uninitialized" };
      await loadFamily();
    } catch (error) {
      status(errorMessage(error), "error");
      button.disabled = false;
    }
  });
  app.querySelector("#forgot-password").addEventListener("click", () => renderRecovery());
}

function renderSignUp() {
  shell(`${brand()}
    <section class="panel">
      <h2>Créer le compte parent</h2>
      <p class="muted">Un compte parent protège les profils et les résultats de toute la famille.</p>
      <form class="form" id="signup-form">
        <label>Adresse e-mail<input name="email" type="email" autocomplete="email" required maxlength="254"></label>
        <label>Mot de passe<input name="password" type="password" autocomplete="new-password" required maxlength="256"></label>
        <button class="primary" type="submit" id="signup-submit">Créer mon compte</button>
      </form>
      <button class="link-button" id="back-login" type="button">Retour à la connexion</button>
      <p class="status" data-status role="status"></p>
    </section>`);
  app.querySelector("#signup-form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = app.querySelector("#signup-submit");
    button.disabled = true;
    status("Création du compte…");
    const data = new FormData(event.currentTarget);
    try {
      const result = await state.runtime.signUp(String(data.get("email")), String(data.get("password")));
      if (result?.session) await loadFamily();
      else status("Compte créé. Consulte l’e-mail du parent pour confirmer l’adresse, puis connecte-toi.", "success");
    } catch (error) {
      status(errorMessage(error), "error");
    } finally {
      const current = app.querySelector("#signup-submit");
      if (current) current.disabled = false;
    }
  });
  app.querySelector("#back-login").addEventListener("click", () => renderAuth());
}

function renderPasswordReset() {
  shell(`${brand()}
    <section class="panel">
      <h2>Choisir un nouveau mot de passe</h2>
      <p class="muted">Choisis un mot de passe que seul le parent connaît.</p>
      <form class="form" id="reset-form">
        <label>Nouveau mot de passe<input name="password" type="password" autocomplete="new-password" required minlength="10" maxlength="256"></label>
        <label>Confirmer le mot de passe<input name="confirm" type="password" autocomplete="new-password" required minlength="10" maxlength="256"></label>
        <button class="primary" type="submit">Enregistrer le mot de passe</button>
      </form>
      <p class="status" data-status role="status"></p>
    </section>`);
  app.querySelector("#reset-form").addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password"));
    if (password !== String(data.get("confirm"))) return status("Les deux mots de passe ne correspondent pas.", "error");
    try {
      await state.runtime.auth.updatePassword(password);
      status("Mot de passe modifié. Reconnecte-toi.", "success");
      await state.runtime.signOut();
      renderAuth("Mot de passe modifié. Tu peux te connecter.");
    } catch (error) { status(errorMessage(error), "error"); }
  });
}

function renderRecovery() {
  shell(`${brand()}
    <section class="panel">
      <h2>Récupérer le compte parent</h2>
      <p class="muted">Indique l’adresse e-mail du compte. Si elle est enregistrée, le fournisseur enverra un lien de récupération.</p>
      <form class="form" id="recovery-form">
        <label>Adresse e-mail<input name="email" type="email" autocomplete="email" required maxlength="254"></label>
        <button class="primary" type="submit">Envoyer le lien</button>
      </form>
      <button class="link-button" id="back-login" type="button">Retour à la connexion</button>
      <p class="status" data-status role="status"></p>
    </section>`);
  app.querySelector("#recovery-form").addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      await state.runtime.auth.resetPassword(String(data.get("email")), window.location.origin + "/");
      status("Si cette adresse correspond à un compte, un e-mail de récupération a été envoyé.", "success");
    } catch {
      status("La demande n’a pas abouti. Réessaie plus tard.", "error");
    }
  });
  app.querySelector("#back-login").addEventListener("click", () => renderAuth());
}

async function loadFamily() {
  const generation = state.profileFlowGeneration;
  shell(`${brand()}<section class="panel"><p>Chargement de l’espace familial…</p></section>`);
  try {
    const snapshot = await refreshFamily({ isCurrent: () => generation === state.profileFlowGeneration });
    if (!snapshot || generation !== state.profileFlowGeneration) return;
    if (state.access?.kind === "guest") renderGuest();
    else renderFamily();
  } catch (error) {
    try {
      if (await restoreFamilyCache(error)) return;
    } catch {
      renderAuth(errorMessage(error));
      return;
    }
    if (error?.code === "FAMILY_NOT_FOUND") {
      const session = await state.runtime.getSession();
      if (session?.user?.is_anonymous === true || state.access?.kind === "guest") renderGuestBootstrap();
      else renderCreateFamily();
    } else renderAuth(errorMessage(error));
  }
}

function renderGuestBootstrap() {
  shell(`${brand()}
    <section class="panel" data-screen="guest-bootstrap">
      <span class="pill">Mode découverte</span>
      <h2>Crée ton espace invité</h2>
      <p class="muted">Un seul profil enfant et un seul appareil sont associés à cet espace. Aucun compte parent n’est créé.</p>
      <form class="form" id="guest-bootstrap-form">
        <label>Prénom ou pseudonyme<input name="displayName" required maxlength="80" value="Mon profil"></label>
        <label>Niveau<select name="level"><option value="6e">6e</option><option value="Seconde">Seconde</option></select></label>
        <button class="primary" type="submit">Commencer à découvrir</button>
      </form>
      <button class="link-button" id="signout" type="button">Quitter le mode invité</button>
      <p class="status" data-status role="status"></p>
    </section>`);
  app.querySelector("#guest-bootstrap-form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector("button");
    button.disabled = true;
    const data = new FormData(event.currentTarget);
    try {
      const result = await state.runtime.bootstrapGuest({
        displayName: String(data.get("displayName")),
        level: String(data.get("level"))
      });
      state.access = result.access;
      await setFamilySnapshot(result.snapshot);
      renderGuest();
    } catch (error) {
      status(errorMessage(error), "error");
      button.disabled = false;
    }
  });
  app.querySelector("#signout").addEventListener("click", signOut);
}

function renderGuest(message = "") {
  const profile = familyProfiles()[0];
  if (!profile) return renderGuestBootstrap();
  const pending = state.access?.state === "adult_conversion_pending_email_confirmation";
  shell(`${brand()}
    <section class="panel" data-screen="guest-space" data-profile-id="${escapeText(profile.profileId)}">
      <div class="topline"><span class="pill">Espace invité</span><button class="link-button small" id="signout" type="button">Quitter</button></div>
      <h2>Bonjour ${escapeText(profile.displayName)}</h2>
      <p class="muted">Ce profil unique est enregistré sur cet appareil. Les fonctions parentales et le PIN reste désactivés tant qu’un adulte n’a pas confirmé son e-mail.</p>
      ${state.familyFromCache ? familyOfflineNotice() : ""}
      ${pending ? '<p class="status" data-conversion-pending>Un rattachement adulte est en attente de confirmation e-mail. Ton espace invité reste utilisable.</p>' : ""}
      ${aiQuotaPanel()}
      <div class="actions">
        <button class="primary" id="open-guest-game" type="button">Ouvrir Flam’Quiz</button>
        <button class="secondary" id="guest-conversion" type="button">Rattacher à un compte adulte</button>
      </div>
      <form class="form" id="guest-level-form">
        <label>Niveau scolaire<select name="level"><option value="6e" ${profile.level === "6e" ? "selected" : ""}>6e</option><option value="Seconde" ${profile.level === "Seconde" ? "selected" : ""}>Seconde</option></select></label>
        <button class="secondary" type="submit">Changer le niveau</button>
      </form>
      <p class="status" data-status role="status">${escapeText(message)}</p>
    </section>`);
  void refreshAiQuota(profile.profileId);
  app.querySelector("#open-guest-game").addEventListener("click", () => enterChildSpace(profile, null));
  app.querySelector("#guest-conversion").addEventListener("click", () => {
    if (pending && state.conversionIntentId) void handleConversionIntent(state.conversionIntentId);
    else renderGuestConversion();
  });
  app.querySelector("#guest-level-form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector("button");
    button.disabled = true;
    const level = String(new FormData(event.currentTarget).get("level"));
    try {
      const profileSnapshot = await state.runtime.getProfileSnapshot(profile.profileId);
      const result = await state.runtime.setProfileLevel(profile.profileId, level, profileSnapshot.snapshot.revision);
      await setFamilySnapshot(result.familySnapshot);
      renderGuest("Niveau mis à jour. L’historique des anciens niveaux est conservé.");
    } catch (error) {
      status(errorMessage(error), "error");
      button.disabled = false;
    }
  });
  app.querySelector("#signout").addEventListener("click", signOut);
}

function renderCurator() {
  state.profileFlowGeneration += 1;
  const generation = state.profileFlowGeneration;
  shell(`${brand()}<div id="curator-root"></div>`);
  const root = app.querySelector("#curator-root");
  state.curatorCleanup = mountCurator({
    root,
    runtime: state.runtime,
    isCurrent: () => generation === state.profileFlowGeneration,
    onExit: () => {
      if (generation !== state.profileFlowGeneration) return;
      if (state.familySnapshot) renderFamily();
      else renderCreateFamily();
    }
  });
}

function renderCreateFamily() {
  shell(`${brand()}
    <section class="panel">
      <span class="pill">Compte parent connecté</span>
      <h2>Créer l’espace familial</h2>
      <p class="muted">Les quiz, profils et résultats de la famille seront conservés ensemble et isolés des autres familles.</p>
      <form class="form" id="family-form">
        <label>Nom de la famille<input name="name" required maxlength="100" placeholder="Ex. : Famille Martin"></label>
        <button class="primary" type="submit">Créer l’espace familial</button>
      </form>
      <div class="actions"><button class="secondary" id="open-curator" type="button">Administration du catalogue</button></div>
      <button class="link-button" id="signout" type="button">Se déconnecter</button>
      <p class="status" data-status role="status"></p>
    </section>`);
  app.querySelector("#open-curator").addEventListener("click", renderCurator);
  app.querySelector("#family-form").addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      const result = await state.runtime.createFamily(String(data.get("name")));
      await setFamilySnapshot(result.snapshot);
      renderFamily();
    } catch (error) { status(errorMessage(error), "error"); }
  });
  app.querySelector("#signout").addEventListener("click", signOut);
}

function renderFamily() {
  const snapshot = state.familySnapshot;
  const familyName = snapshot?.data?.name || "Espace familial";
  const profiles = familyProfiles(snapshot);
  shell(`${brand()}
    <section class="panel" data-screen="family">
      <div class="topline"><span class="pill">Compte parent connecté</span><button class="link-button small" id="signout" type="button">Déconnexion</button></div>
      <h2>${escapeText(familyName)}</h2>
      <p class="muted">Les profils enfants sont gérés ici par le parent.</p>
      ${state.familyFromCache ? familyOfflineNotice() : ""}
      <div class="actions"><button class="secondary" id="child-picker" type="button">Espace enfants (sélecteur de profils)</button>
        <button class="secondary" id="open-curator" type="button">Administration du catalogue</button></div>
      <div class="profile-list" id="profiles"></div>
      <div class="divider"></div>
      <h2>Ajouter un profil enfant</h2>
      <form class="form" id="profile-form">
        <label>Prénom ou pseudonyme<input name="displayName" required maxlength="80" placeholder="Prénom de l’enfant"></label>
        <label>Niveau (contrôlé par le serveur)<select name="level"><option value="6e">6e</option><option value="Seconde">Seconde</option></select></label>
        <button class="primary" type="submit">Ajouter le profil</button>
      </form>
      <p class="status" data-status role="status"></p>
    </section>`);
  const list = app.querySelector("#profiles");
  if (!profiles.length) list.innerHTML = '<p class="muted small">Aucun profil enfant pour le moment.</p>';
  for (const profile of profiles) {
    const row = document.createElement("div");
    row.className = "profile-item";
    const name = document.createElement("span");
    name.className = "profile-name";
    name.textContent = profile.displayName;
    const badge = document.createElement("span");
    badge.className = "small muted";
    badge.textContent = profile.status === "active" ? "Prêt" : "Désactivé";
    const pinBadge = document.createElement("span");
    pinBadge.className = "small muted";
    pinBadge.dataset.pinBadge = profile.profileId;
    pinBadge.textContent = profile.pinEnabled ? "PIN actif" : "Sans PIN";
    const levelBadge = document.createElement("span");
    levelBadge.className = "small muted";
    levelBadge.dataset.levelBadge = profile.profileId;
    levelBadge.textContent = "Niveau " + (profile.level || "6e");
    row.append(name, badge, pinBadge, levelBadge);
    // M165.1 — changement de niveau contrôlé serveur (liste blanche + CAS de révision profil).
    const levelSelect = document.createElement("select");
    levelSelect.dataset.levelSelect = profile.profileId;
    for (const level of ["6e", "Seconde"]) {
      const option = document.createElement("option");
      option.value = level;
      option.textContent = level;
      if ((profile.level || "6e") === level) option.selected = true;
      levelSelect.append(option);
    }
    const levelButton = document.createElement("button");
    levelButton.type = "button";
    levelButton.className = "link-button small";
    levelButton.textContent = "Changer le niveau";
    levelButton.addEventListener("click", async () => {
      levelButton.disabled = true;
      try {
        const profileSnapshot = await state.runtime.getProfileSnapshot(profile.profileId, "dec035");
        const result = await state.runtime.setProfileLevel(profile.profileId, levelSelect.value, profileSnapshot.snapshot.revision);
        await setFamilySnapshot(result.familySnapshot);
        renderFamily();
        status("Niveau mis à jour : " + result.level + ". Les compteurs de progression portent désormais sur ce niveau.", "success");
      } catch (error) {
        status(errorMessage(error), "error");
        levelButton.disabled = false;
      }
    });
    row.append(levelSelect, levelButton);
    if (profile.status === "active") {
      const launch = document.createElement("button");
      launch.type = "button";
      launch.className = "secondary small";
      launch.textContent = "Ouvrir Flam’Quiz";
      launch.addEventListener("click", () => openProfileFlow(profile));
      row.append(launch);
      if (profile.pinEnabled) {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "link-button small";
        remove.textContent = "Supprimer le PIN";
        remove.dataset.parentalRemove = profile.profileId;
        remove.addEventListener("click", () => renderParentalRemove(profile));
        row.append(remove);
      }
    }
    const deleteProfile = document.createElement("button");
    deleteProfile.type = "button";
    deleteProfile.className = "link-button small";
    deleteProfile.textContent = "Supprimer le profil";
    deleteProfile.dataset.deleteProfile = profile.profileId;
    deleteProfile.addEventListener("click", () => renderProfileDeletion(profile));
    row.append(deleteProfile);
    list.append(row);
  }
  app.querySelector("#child-picker").addEventListener("click", () => renderProfilePicker());
  app.querySelector("#open-curator").addEventListener("click", renderCurator);
  app.querySelector("#profile-form").addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const button = event.currentTarget.querySelector("button");
    button.disabled = true;
    try {
      const result = await state.runtime.createProfile(String(data.get("displayName")), snapshot.revision, String(data.get("level") || "6e"));
      await setFamilySnapshot(result.familySnapshot);
      renderFamily();
      status("Profil ajouté.", "success");
    } catch (error) {
      status(errorMessage(error), "error");
      if (error?.code === "FAMILY_REVISION_CONFLICT") await loadFamily();
    } finally {
      const current = app.querySelector("#profile-form button");
      if (current) current.disabled = false;
    }
  });
  app.querySelector("#signout").addEventListener("click", signOut);
}

// --- M160 : sélecteur familial enfant (DEC-030/031) ---

function renderProfilePicker(message = "") {
  // Toute navigation vers le sélecteur invalide les ouvertures/PIN encore en attente.
  state.profileFlowGeneration += 1;
  const profiles = familyProfiles().filter(profile => profile.status === "active");
  shell(`${brand()}
    <section class="panel" data-screen="profile-picker">
      <h2>Qui utilise Flam’Quiz ?</h2>
      <p class="muted">Choisis ton profil. Un code peut être demandé pour certains profils.</p>
      ${state.familyFromCache ? familyOfflineNotice() : ""}
      <div class="profile-list" id="picker-profiles"></div>
      <div class="actions">
        <button class="link-button" id="parent-gate" type="button">Espace parental</button>
        <button class="link-button" id="signout" type="button">Déconnexion</button>
      </div>
      <p class="status" data-status role="status">${escapeText(message)}</p>
    </section>`);
  const list = app.querySelector("#picker-profiles");
  if (!profiles.length) list.innerHTML = '<p class="muted small">Aucun profil actif.</p>';
  for (const profile of profiles) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "secondary profile-choice";
    button.dataset.profileChoice = profile.profileId;
    button.textContent = (profile.pinEnabled ? "🔒 " : "") + profile.displayName;
    button.addEventListener("click", () => openProfileFlow(profile));
    list.append(button);
  }
  app.querySelector("#parent-gate").addEventListener("click", () => renderParentGate());
  app.querySelector("#signout").addEventListener("click", signOut);
}

async function openProfileFlow(profile) {
  const generation = ++state.profileFlowGeneration;
  if (state.access?.kind === "guest") return enterChildSpace(profile, null, generation);
  const pinClient = pinClientFor(profile.profileId);
  try {
    await pinClient.syncFromFamilySnapshot(state.familySnapshot);
    if (generation !== state.profileFlowGeneration) return;
    const pinState = await pinClient.getState();
    if (generation !== state.profileFlowGeneration) return;
    if (pinState.pinEnabled) {
      renderPinEntry(profile, pinClient, "", generation);
      return;
    }
    await enterChildSpace(profile, pinClient, generation);
  } catch (error) {
    if (generation === state.profileFlowGeneration) status(errorMessage(error), "error");
  }
}

function renderPinEntry(profile, pinClient, message = "", generation = state.profileFlowGeneration) {
  pinClient.getState().then(pinState => {
    if (generation !== state.profileFlowGeneration) return;
    shell(`${brand()}
      <section class="panel" data-screen="pin-entry">
        <h2>Code de ${escapeText(profile.displayName)}</h2>
        <p class="muted">Ce profil est protégé. Demande de l’aide à un adulte si tu as oublié.</p>
        <form class="form" id="pin-form">
          <label>Code secret<input name="pin" type="password" inputmode="numeric" pattern="[0-9]{4,6}" autocomplete="off" required maxlength="6" data-pin-input></label>
          <button class="primary" type="submit" id="pin-submit" ${pinState.locked ? "disabled" : ""}>Ouvrir mon profil</button>
        </form>
        <button class="link-button" id="pin-cancel" type="button">Annuler</button>
        <p class="status" data-status role="status">${escapeText(message || (pinState.locked ? `Trop d’essais. Réessaie dans ${pinState.retryAfter} s.` : ""))}</p>
      </section>`);
    app.querySelector("#pin-form").addEventListener("submit", async event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const button = app.querySelector("#pin-submit");
      button.disabled = true;
      try {
        const unlocked = await pinClient.unlock(String(data.get("pin")), {
          isCurrent: () => generation === state.profileFlowGeneration
        });
        if (unlocked?.cancelled || generation !== state.profileFlowGeneration) return;
        await enterChildSpace(profile, pinClient, generation);
      } catch (error) {
        if (generation !== state.profileFlowGeneration) return;
        if (error?.code === "PIN_LOCKED") {
          const pinState = await pinClient.getState();
          if (generation !== state.profileFlowGeneration) return;
          status(`Trop d’essais. Réessaie dans ${pinState.retryAfter} s.`, "error");
          renderPinEntry(profile, pinClient, `Trop d’essais. Réessaie dans ${pinState.retryAfter} s.`, generation);
          return;
        }
        status(errorMessage(error), "error");
        button.disabled = false;
      }
    });
    app.querySelector("#pin-cancel").addEventListener("click", () => renderProfilePicker());
  });
}

// M168 — récupération d'une génération IA dont la réponse a été perdue (coupure, rechargement,
// changement de profil) : le pending local est réconcilié avec le registre serveur scopé au
// profil. Un quiz completed est déjà persisté côté serveur : il apparaîtra dans « Mes derniers
// quiz » au chargement du jeu. Jamais de republication ni de nouvel appel fournisseur ici.
async function reconcilePendingAiGeneration(profileId) {
  const key = "flamquiz.ai-pending." + profileId;
  const familyId = state.familySnapshot?.scope?.familyId || state.familySnapshot?.data?.familyId;
  if (isProfileDeletedLocally(localStorage, familyId, profileId)) {
    try { localStorage.removeItem(key); } catch {}
    return;
  }
  let pending = null;
  try {
    const raw = localStorage.getItem(key);
    if (raw) pending = JSON.parse(raw);
  } catch { pending = null; }
  if (!pending || typeof pending.generationId !== "string"
    || !/^[A-Za-z0-9._:-]{1,128}$/.test(pending.generationId)
    || typeof pending.fingerprint !== "string" || !/^[a-f0-9]{64}$/i.test(pending.fingerprint)) return;
  let result;
  try {
    result = await state.runtime.getAiGeneration(profileId, pending.generationId);
  } catch (error) {
    if (error?.code === "PROFILE_DELETED" || error?.code === "PROFILE_NOT_FOUND") await handleProfileDeleted(profileId);
    return;
  }
  if (isProfileDeletedLocally(localStorage, familyId, profileId)) {
    try { localStorage.removeItem(key); } catch {}
    await handleProfileDeleted(profileId);
    return;
  }
  if (state.activeProfileId !== profileId) return;
  const generationStatus = result?.generation?.status;
  const banner = app.querySelector("[data-ai-recovery]");
  const matchesGeneration = result?.generation?.generationId === pending.generationId;
  if (matchesGeneration && generationStatus === "completed" && isValidCompletedGeneration(result, pending.generationId, profileId)) {
    try { localStorage.removeItem(key); } catch { /* stockage indisponible */ }
    if (banner) {
      banner.hidden = false;
      banner.textContent = `Ton quiz « ${result.quiz.title || "sans titre"} » est prêt : retrouve-le dans « Mes derniers quiz ».`;
    }
  } else if (matchesGeneration && (generationStatus === "unusable_source" || generationStatus === "failed_final")) {
    try { localStorage.removeItem(key); } catch { /* stockage indisponible */ }
    if (banner) {
      banner.hidden = false;
      banner.textContent = "La dernière création de quiz n’a pas abouti. Tu peux réessayer avec une nouvelle photo, ou demander à un adulte.";
    }
  } else if (matchesGeneration && generationStatus === "failed_retryable" && pending.contractVersion !== AI_GENERATION_CONTRACT_VERSION) {
    try { localStorage.removeItem(key); } catch {}
    if (banner) {
      banner.hidden = false;
      banner.textContent = "La création précédente a échoué. Tu peux réessayer : une nouvelle intention sera créée sans réutiliser l’ancien identifiant.";
    }
  } else if (matchesGeneration && generationStatus === "outcome_unknown" && banner) {
    banner.hidden = false;
    banner.textContent = "La création précédente est encore en cours de vérification. Garde cette intention : ne relance pas une nouvelle génération pour le moment.";
  }
  // failed_retryable v2, accepted, running et outcome_unknown conservent le pending.
}

function nativeSourceText(source, subject) {
  const projection = subject === "progression";
  if (source === "loading") return projection ? "Vérification de la progression auprès du serveur…" : "Chargement des quiz enregistrés…";
  if (source === "fresh") return projection ? "Snapshot serveur vérifié pour ce profil." : "Quiz à jour depuis le serveur.";
  if (source === "cache") {
    const offline = navigator.onLine === false ? "Hors ligne · " : "Actualisation impossible · ";
    return offline + (projection ? "copie locale de la dernière progression reçue ; elle n'est pas revalidée hors ligne." : "derniers quiz synchronisés.");
  }
  return projection ? "Aucune progression serveur vérifiable. Aucun compteur local n’est affiché." : "Aucun quiz synchronisé disponible pour le moment.";
}

function nativeProjectionPanel(native) {
  const view = native.projection?.view || null;
  const sourceLabel = native.projectionSource === "fresh" ? "Serveur vérifié"
    : native.projectionSource === "cache" ? "Copie locale" : "Indisponible";
  const sourceDescription = native.projectionSource === "fresh" ? "Progression vérifiée par le serveur :"
    : native.projectionSource === "cache" ? "Dernière progression connue sur cet appareil :" : "Progression indisponible :";
  return `<section class="panel native-progression" data-progression-certified data-source="${escapeText(native.projectionSource)}">
    <div class="native-section-heading"><h2>Ma progression</h2><span class="pill">${sourceLabel}</span></div>
    <p>${sourceDescription} <strong data-progression-badges>${view ? `${view.badgeCount} / 19 badges acquis` : "—"}</strong> · <span data-progression-stars>${view ? `${view.stars} étoiles historiques` : "—"}</span></p>
    <p class="small" data-progression-lessons>${view ? `${view.explored} leçons explorées, ${view.mastered} maîtrisées (meilleurs scores courants)` : "Progression indisponible"}</p>
    <p class="small muted" data-projection-state>${escapeText(nativeSourceText(native.projectionSource, "progression"))}</p>
  </section>`;
}

function nativeQuizButton(native, index) {
  const quiz = native.quizzes[index];
  const identifier = quiz.quizId || quiz.id || `quiz-${index}`;
  const pausedId = native.paused?.quizId || native.paused?.quiz?.quizId || native.paused?.quiz?.id;
  const paused = pausedId && pausedId === identifier;
  const stateLabel = paused ? "En pause" : quiz.best === null || quiz.best === undefined ? "À reprendre" : "Terminé · Rejouer";
  return `<button class="secondary quiz-card" type="button" data-native-quiz="${index}" data-quiz-id="${escapeText(identifier)}">
    <span class="quiz-card-title">${escapeText(quiz.title)}</span>
    <span class="small muted">${escapeText(quiz.subject || "Autres quiz")} · ${quiz.questions.length} question${quiz.questions.length > 1 ? "s" : ""}${quiz.level ? ` · ${escapeText(quiz.level)}` : ""}</span>
    <strong>${escapeText(stateLabel)}</strong>
  </button>`;
}

function quizIdentity(quiz) {
  return {
    quizId: quiz?.quizId || quiz?.id || "",
    quizVersion: quiz?.quizVersion || ""
  };
}

function sameQuizIdentity(left, right) {
  const a = quizIdentity(left);
  const b = quizIdentity(right);
  return Boolean(a.quizId && a.quizVersion && a.quizId === b.quizId && a.quizVersion === b.quizVersion);
}

function trackNativeRevisionMistakes(native, sessionState) {
  if (!native.activeQuiz || !sameQuizIdentity(native.activeQuiz, sessionState?.quiz)) return;
  sessionState.answers.forEach((answer, index) => {
    if (answer !== null && answer !== sessionState.quiz.questions[index]?.answer) {
      native.revisionMistakeQuestions.add(index);
    }
  });
}

function captureCompletedRevision(native, outcome) {
  const current = state.currentQuizState;
  const source = native.activeQuiz;
  if (outcome !== "finished" || !current || !source || !sameQuizIdentity(source, current.quiz)
    || source.quizType === "revision" || source.rev === true
    || current.answers.length !== source.questions.length
    || current.answers.some(answer => !Number.isInteger(answer))) return;
  trackNativeRevisionMistakes(native, current);
  const incorrectCount = native.revisionMistakeQuestions.size;
  if (incorrectCount === 0) return;
  const items = [...native.revisionMistakeQuestions].sort((left, right) => left - right).map(index => {
    const question = source.questions[index];
    return {
      index,
      prompt: question.q,
      request: revisionRequest(source, question)
    };
  });
  native.completedRevision = { source, incorrectCount, items };
}

function revisionRequest(source, question) {
  if (!question?.questionId || !question?.questionVersion) return null;
  const request = {
    source: quizIdentity(source),
    questionId: question.questionId,
    questionVersion: question.questionVersion
  };
  return isValidRevisionResourceRequest(request) ? request : null;
}

function ownedRevisionQuiz(quiz, profileId) {
  const owned = JSON.parse(JSON.stringify(quiz));
  if (owned.profileId === undefined) {
    Object.defineProperty(owned, "profileId", {
      value: profileId,
      enumerable: false,
      configurable: true,
      writable: true
    });
  }
  return owned;
}

function revisionErrorMessage(error) {
  if (error?.code === "NETWORK_UNAVAILABLE") return "La connexion est nécessaire pour retrouver cette ressource. Ta demande est conservée sur cet appareil ; aucune génération IA ne sera lancée.";
  if (["REVISION_SOURCE_NOT_AUTHORIZED", "REVISION_RESOURCE_NOT_AUTHORIZED", "REVISION_SOURCE_NOT_FOUND"].includes(error?.code)) {
    return "La source ou la ressource préparée n’est plus disponible ou autorisée. Aucun contenu n’est ouvert et ton résultat précédent reste intact.";
  }
  if (error?.code === "REVISION_OFFLINE_GRANT_EXPIRED") return "L’autorisation de cette copie locale est expirée. Reconnecte-toi pour la revalider ; aucune génération IA ne sera lancée.";
  if (error?.code === "REVISION_KEYRING_DISABLED") return "La clé de sécurité locale n’est plus autorisée. Reconnecte-toi pour synchroniser une configuration récente ; aucune copie hors ligne ne sera ouverte.";
  if (["REVISION_OFFLINE_GRANT_REQUIRED", "REVISION_OFFLINE_GRANT_INVALID"].includes(error?.code)) {
    return "Cette copie locale ne possède pas d’autorisation signée valide. Elle ne sera pas ouverte ; aucune génération IA ne la remplacera.";
  }
  return "La ressource préparée n’a pas pu être ouverte. Ton activité et ton résultat précédents sont inchangés, et aucun appel IA n’a été lancé.";
}

function nativeRevisionPanel(native) {
  const proposal = native.revisionProposal;
  if (!proposal) return "";
  const selected = proposal.items?.[proposal.selectedIndex] || null;
  const offered = proposal.status === "offered";
  const ready = proposal.status === "ready" && proposal.quiz && proposal.resolution;
  const loading = proposal.status === "loading" || native.revisionBusy || native.revisionReconciling;
  const canAccept = Boolean(selected?.request) && (offered
    || ((proposal.status === "error" || proposal.status === "offline") && proposal.retryable));
  const unavailableMessage = "Aucune ressource préparée n’est disponible pour cette question. Aucune génération IA ne sera lancée ; tu peux poursuivre ton parcours normalement.";
  const message = offered && selected && !selected.request
    ? unavailableMessage
    : proposal.message || (offered
      ? `Tu as rencontré ${proposal.incorrectCount} difficulté${proposal.incorrectCount > 1 ? "s" : ""} dans « ${proposal.source.title} ». Choisis une question à retravailler avec une ressource préparée.`
      : "Cette révision est une activité séparée.");
  const expiry = proposal.expiresAt ? new Date(proposal.expiresAt).toLocaleString("fr-FR") : "";
  return `<section class="panel native-revision" data-revision-proposal data-revision-status="${escapeText(proposal.status)}" data-revision-question-id="${escapeText(selected?.request?.questionId || "")}" data-revision-offline="${proposal.offline === true}">
    <h2>Réviser avec une ressource préparée</h2>
    <p data-revision-message>${escapeText(message)}</p>
    ${proposal.items?.length > 1 && !loading && !ready ? `<label>Question à retravailler<select data-revision-question>${proposal.items.map((item, index) => `<option value="${index}" ${index === proposal.selectedIndex ? "selected" : ""}>${escapeText(item.prompt)}</option>`).join("")}</select></label>` : ""}
    ${ready ? `<div class="panel" data-revision-resource><h3>Explication préparée</h3><p data-revision-explanation>${escapeText(proposal.resolution.link.explanation)}</p><p class="small muted">Notion : ${escapeText(proposal.resolution.link.notionId)} · Compétence : ${escapeText(proposal.resolution.link.competencyId)}</p></div>` : ""}
    ${proposal.offline && ready ? `<p class="small muted" data-revision-offline-notice>Copie locale autorisée jusqu’au ${escapeText(expiry)}, non revalidée pendant la coupure. Les révocations serveur seront prioritaires au retour réseau.</p>` : ""}
    <p class="small muted">Cette activité ne modifie ni ton résultat précédent, ni ta maîtrise de la leçon, ni tes récompenses. Aucun appel IA et aucun quota ne sont utilisés. Tu peux ignorer cette proposition sans rien perdre.</p>
    <div class="actions">
      ${canAccept && !loading ? `<button class="primary" type="button" data-revision-accept>${offered ? "Oui, utiliser la ressource préparée" : "Réessayer"}</button>` : ""}
      ${ready && !loading ? '<button class="primary" type="button" data-revision-open>Ouvrir ma révision</button>' : ""}
      ${!loading ? `<button class="secondary" type="button" data-revision-dismiss>${offered ? "Non, merci" : "Fermer"}</button>` : ""}
    </div>
  </section>`;
}

function createNativeStartId() {
  if (globalThis.crypto?.randomUUID) return `start-${globalThis.crypto.randomUUID()}`;
  return `start-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function nativeCatalogueSourceText(source) {
  if (source === "loading") return "Chargement du catalogue du niveau…";
  if (source === "fresh") return "Catalogue officiel commun, à jour depuis le serveur. Seules les leçons de ton niveau sont affichées.";
  if (source === "cache") {
    const offline = navigator.onLine === false ? "Hors ligne · " : "Actualisation impossible · ";
    return offline + "dernière copie du catalogue synchronisée pour ce profil et ce niveau.";
  }
  return "Catalogue indisponible. Aucune leçon locale n’est inventée ; réessaie lorsque la connexion sera rétablie.";
}

function destroyNativeCatalogue(native) {
  if (!native) return;
  const navigationState = native.catalogueMount?.controller.getState();
  if (navigationState) native.catalogueNavigationState = navigationState;
  native.catalogueMount?.destroy();
  native.catalogueMount = null;
}

function mountNativeCatalogue(native, content) {
  const root = content.querySelector("[data-native-catalogue-root]");
  const detail = content.querySelector("[data-catalogue-lesson-detail]");
  if (!root || !detail) return;
  if (!native.catalogue?.lessons?.length) {
    root.textContent = native.catalogueSource === "fresh" || native.catalogueSource === "cache"
      ? "Aucun catalogue n’est disponible pour ce niveau."
      : nativeCatalogueSourceText(native.catalogueSource);
    return;
  }
  const model = buildCatalogueNavigationModel(native.catalogue.lessons, null, { level: native.profile.level });
  if (model.invalidCount !== 0 || model.lessonCount !== native.catalogue.lessons.length) {
    root.textContent = "Le catalogue reçu est invalide et n’a pas été affiché.";
    return;
  }
  const generation = state.profileFlowGeneration;
  const profileId = native.profile.profileId;
  const isCurrent = () => generation === state.profileFlowGeneration && state.native === native
    && !native.destroyed && state.activeProfileId === profileId;
  const resolveQuizzes = lessonId => resolveCatalogueLessonQuizzes({
    catalogue: native.catalogue.lessons,
    quizzes: native.catalogueQuizzes,
    lessonId,
    profileId,
    validateQuiz: isValidQuizForStart
  });
  root.dataset.catalogueProgression = model.progressionSource;
  native.catalogueMount = mountNativeCatalogueNavigation(root, model, {
    onLessonSelect: lesson => {
      if (!isCurrent()) return;
      const resolution = resolveQuizzes(lesson.id);
      const title = document.createElement("strong");
      title.textContent = lesson.title;
      const path = document.createElement("p");
      path.textContent = `${lesson.levelId} → ${lesson.subjectId} → ${lesson.chapterId}`;
      const availability = document.createElement("p");
      const children = [title, path, availability];
      const identities = resolution.quizzes.map(quiz => JSON.stringify([String(quiz.quizId || quiz.id || ""), quiz.quizVersion ?? null]));
      const ambiguous = new Set(identities).size !== identities.length;
      if (resolution.status === "ready" && !ambiguous) {
        availability.textContent = `${resolution.quizzes.length} contenu${resolution.quizzes.length > 1 ? "s" : ""} pédagogique${resolution.quizzes.length > 1 ? "s" : ""} autorisé${resolution.quizzes.length > 1 ? "s" : ""} pour cette leçon. Aucune génération de quiz n’est lancée et aucun quota n’est utilisé.`;
        const list = document.createElement("div");
        list.className = "native-card-grid";
        list.dataset.catalogueQuizList = "";
        resolution.quizzes.forEach((quiz, index) => {
          const identifier = String(quiz.quizId || quiz.id || "");
          const button = document.createElement("button");
          button.type = "button";
          button.className = "secondary quiz-card";
          button.dataset.catalogueQuiz = String(index);
          button.dataset.quizId = identifier;
          const quizTitle = document.createElement("span");
          quizTitle.className = "quiz-card-title";
          quizTitle.textContent = quiz.title;
          const metadata = document.createElement("span");
          metadata.className = "small muted";
          metadata.textContent = `${quiz.subject || "Autres quiz"} · ${quiz.questions.length} question${quiz.questions.length > 1 ? "s" : ""}${quiz.level ? ` · ${quiz.level}` : ""}`;
          const action = document.createElement("strong");
          action.textContent = "Ouvrir ce quiz";
          button.append(quizTitle, metadata, action);
          button.addEventListener("click", () => {
            if (!isCurrent()) return;
            const current = resolveQuizzes(lesson.id);
            if (current.status !== "ready") return;
            const matches = current.quizzes.filter(candidate => JSON.stringify([String(candidate.quizId || candidate.id || ""), candidate.quizVersion ?? null]) === identities[index]);
            if (matches.length === 1) void startNativeQuiz(matches[0]);
          });
          list.append(button);
        });
        children.push(list);
      } else if (resolution.status === "ready") {
        availability.textContent = "Les quiz associés à cette leçon sont ambigus. Aucun quiz n’est lancé.";
      } else if (resolution.status === "no_quiz") {
        availability.textContent = native.catalogueQuizSource === "fresh"
          ? "Aucun contenu pédagogique autorisé n’est disponible pour cette leçon. Les quiz personnels restent dans Mes quiz. Aucune génération de quiz n’est lancée et aucun quota n’est utilisé."
          : "Les autorisations pédagogiques ne peuvent pas être revalidées. Aucun quiz n’est affiché sans preuve serveur fraîche. Aucune génération de quiz n’est lancée et aucun quota n’est utilisé.";
      } else {
        availability.textContent = "Cette leçon ne peut pas être associée à un quiz de façon fiable. Aucun quiz n’est lancé.";
      }
      detail.replaceChildren(...children);
    }
  });
  const navigationState = native.catalogueNavigationState;
  if (navigationState) {
    const { controller } = native.catalogueMount;
    if (navigationState.levelId) controller.setLevel(navigationState.levelId);
    if (navigationState.subjectId) controller.setSubject(navigationState.subjectId, navigationState.levelId);
    if (navigationState.chapterId) controller.setChapter(navigationState.chapterId, navigationState.subjectId);
    if (navigationState.query) controller.setQuery(navigationState.query);
    const selected = [...root.querySelectorAll("[data-catalogue-lesson]")]
      .find(button => button.dataset.catalogueLesson === navigationState.selectedLessonId);
    selected?.click();
  }
}

async function refreshNativeCatalogue(native) {
  const profileId = native.profile.profileId;
  const level = native.profile.level;
  if (await stopNativeIfDeleted(native)) return;
  if (state.native !== native || native.destroyed || state.activeProfileId !== profileId || native.profile.level !== level) return;
  native.catalogueQuizzes = [];
  native.catalogueQuizSource = "loading";
  renderNativeContent();
  const [catalogueResult, quizzesResult] = await Promise.allSettled([
    state.runtime.getProfileCatalogue(profileId),
    state.runtime.getProfileCatalogueQuizzes(profileId)
  ]);
  if (await stopNativeIfDeleted(native)) return;
  let catalogue = null;
  let source = "unavailable";
  if (catalogueResult.status === "fulfilled") {
    try {
      catalogue = normalizeCatalogueResponse(catalogueResult.value, profileId, level).catalogue;
      source = "fresh";
      writeNativeCatalogueCache(localStorage, profileId, catalogue);
    } catch {
      catalogue = readNativeCatalogueCache(localStorage, profileId, level);
      source = catalogue ? "cache" : "unavailable";
    }
  } else {
    catalogue = readNativeCatalogueCache(localStorage, profileId, level);
    source = catalogue ? "cache" : "unavailable";
  }
  let catalogueQuizzes = [];
  let catalogueQuizSource = "unavailable";
  if (quizzesResult.status === "fulfilled") {
    try {
      catalogueQuizzes = normalizeCatalogueQuizzesResponse(quizzesResult.value, profileId, level).quizzes;
      catalogueQuizSource = "fresh";
    } catch {
      catalogueQuizzes = [];
    }
  }
  if (await stopNativeIfDeleted(native)) return;
  if (state.native !== native || native.destroyed || state.activeProfileId !== profileId || native.profile.level !== level) return;
  if (native.paused && isOfficialCatalogueQuiz(native.paused.quiz)) {
    const authorised = catalogueQuizSource === "fresh"
      ? findAuthorizedOfficialQuiz(catalogueQuizzes, native.paused.quiz)
      : null;
    if (authorised) {
      const restored = restoreAuthorizedOfficialSession(native.paused, authorised);
      if (restored) native.paused = restored;
      else await hideOfficialSession(native, "invalid", { clearSession: true });
    } else {
      const status = catalogueQuizSource === "fresh" ? "unauthorized" : "unavailable";
      await hideOfficialSession(native, status, { clearSession: status === "unauthorized" });
    }
    if (await stopNativeIfDeleted(native)) return;
    if (state.native !== native || native.destroyed || state.activeProfileId !== profileId || native.profile.level !== level) return;
  }
  native.catalogue = catalogue;
  native.catalogueSource = source;
  native.catalogueQuizzes = catalogueQuizzes;
  native.catalogueQuizSource = catalogueQuizSource;
  renderNativeContent();
}

function renderNativeContent() {
  const native = state.native;
  if (!native || native.destroyed) return;
  const content = app.querySelector("[data-native-content]");
  const pausedContainer = app.querySelector("[data-paused-container]");
  const navigation = app.querySelector(".native-nav");
  const gameBar = app.querySelector("[data-native-game-bar]");
  const gameHost = app.querySelector("[data-game-host]");
  if (!content || !pausedContainer || !navigation || !gameBar || !gameHost) return;
  destroyNativeCatalogue(native);
  const game = native.view === "game";
  content.hidden = game;
  navigation.hidden = game;
  gameBar.hidden = !game;
  const gameNotice = gameBar.querySelector("[data-game-notice]");
  if (gameNotice) gameNotice.textContent = game && native.notice ? native.notice : "Lecteur de quiz";
  gameHost.hidden = !game;
  for (const button of navigation.querySelectorAll("[data-native-nav]")) {
    if (button.dataset.nativeNav === native.view) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  const paused = !game && native.paused ? native.paused : null;
  const pausedId = paused?.quizId || paused?.quiz?.quizId || paused?.quiz?.id || "quiz";
  const pausedTitle = paused?.title || paused?.quiz?.title || pausedId;
  pausedContainer.innerHTML = paused ? `<section class="panel native-paused" data-paused-quiz="${escapeText(pausedId)}">
    <p>Quiz en pause : <strong>${escapeText(pausedTitle)}</strong></p>
    <div class="actions"><button class="primary" id="resume-quiz" type="button">Reprendre</button><button class="secondary" id="abandon-quiz" type="button">Abandonner</button></div>
  </section>` : "";
  if (game) {
    content.innerHTML = "";
    return;
  }
  const notice = native.notice ? `<p class="status ${native.noticeKind === "success" ? "success" : "error"}" data-status role="status">${escapeText(native.notice)}</p>` : '<p class="status" data-status role="status"></p>';
  if (native.view === "quizzes") {
    const groups = groupQuizzesBySubject(native.quizzes);
    content.innerHTML = `<section class="native-view-heading"><h1>Mes quiz / Révisions</h1><p class="muted" data-quiz-source>${escapeText(nativeSourceText(native.quizSource, "quizzes"))}</p></section>
      ${notice}${nativeRevisionPanel(native)}
      ${native.invalidQuizCount ? `<p class="status error">${native.invalidQuizCount} document(s) illisible(s) ignoré(s), sans modification.</p>` : ""}
      ${groups.length ? groups.map(([subject, quizzes]) => `<section class="native-quiz-group"><h2>${escapeText(subject)}</h2><div class="native-card-grid">${quizzes.map(quiz => nativeQuizButton(native, native.quizzes.indexOf(quiz))).join("")}</div></section>`).join("") : `<section class="panel"><p>${native.quizSource === "unavailable" ? "Les quiz ne peuvent pas être actualisés. Réessaie lorsque la connexion sera rétablie." : "Aucun quiz enregistré dans ce profil pour le moment."}</p></section>`}
      <p class="small muted">Seuls les quiz enregistrés dans ce profil sont affichés. Le catalogue pédagogique historique n’est pas recopié dans cette vue.</p>`;
  } else if (native.view === "progression") {
    const view = native.projection?.view;
    content.innerHTML = `<section class="native-view-heading"><h1>Ma progression</h1><p class="muted">Valeurs reçues du serveur ou dernière copie locale sur cet appareil.</p></section>
      ${notice}${nativeProjectionPanel(native)}
      <section class="panel native-details"><h2>Repères</h2><p>Quiz terminés : <strong>${view?.quiz ?? "—"}</strong></p><p>Jours d’activité : <strong>${view?.days ?? "—"}</strong></p></section>`;
  } else if (native.view === "catalogue") {
    content.innerHTML = `<section class="native-view-heading"><h1>Catalogue</h1><p class="muted" data-catalogue-source>${escapeText(nativeCatalogueSourceText(native.catalogueSource))}</p></section>
      ${notice}
      <section class="panel native-catalogue-panel"><p class="small muted">Explore le catalogue officiel commun, ses matières, chapitres et leçons de ton niveau. Tes quiz personnels et ta progression restent privés. La progression des leçons n’est pas affichée sans snapshot certifié complet.</p><div data-native-catalogue-root></div></section>
      <section class="panel native-catalogue-detail" data-catalogue-lesson-detail aria-live="polite"><p>Choisis une leçon pour consulter son chemin dans le catalogue.</p></section>`;
  } else {
    const activities = native.quizzes.slice(0, 3).map(quiz => nativeQuizButton(native, native.quizzes.indexOf(quiz))).join("");
    content.innerHTML = `<section class="native-hero"><div><span class="pill">Niveau ${escapeText(native.profile.level || "non renseigné")}</span><h1>Bonjour ${escapeText(native.profile.displayName)}</h1><p class="muted">Retrouve tes quiz et ta progression.</p></div><img class="native-mascot" src="/illustrations/mascotte-emotion-joy.webp" alt="Flamme, la mascotte Flam’Quiz"></section>
      ${notice}${nativeProjectionPanel(native)}${nativeRevisionPanel(native)}
      ${paused ? "" : ""}
      <section class="native-activities"><div class="native-section-heading"><h2>Mes activités</h2><button class="link-button" type="button" data-native-go="quizzes">Tous mes quiz</button></div>
        <p class="small muted" data-quiz-source>${escapeText(nativeSourceText(native.quizSource, "quizzes"))}</p>
        <div class="native-card-grid">${activities || `<p class="panel">${native.quizSource === "unavailable" ? "Les quiz seront affichés après une synchronisation réussie." : "Aucun quiz enregistré pour le moment."}</p>`}</div>
      </section>
      ${native.photoController?.render() || ""}`;
  }
  if (native.view === "catalogue") mountNativeCatalogue(native, content);
  for (const button of content.querySelectorAll("[data-native-go]")) {
    button.addEventListener("click", () => { void showNativeView(button.dataset.nativeGo); });
  }
  for (const button of content.querySelectorAll("[data-native-quiz]")) {
    button.addEventListener("click", () => {
      const quiz = native.quizzes[Number(button.dataset.nativeQuiz)];
      if (quiz) void startNativeQuiz(quiz);
    });
  }
  const revisionAccept = content.querySelector("[data-revision-accept]");
  if (revisionAccept) revisionAccept.addEventListener("click", () => { void acceptNativeRevision(native); });
  const revisionOpen = content.querySelector("[data-revision-open]");
  if (revisionOpen) revisionOpen.addEventListener("click", () => {
    if (native.revisionProposal?.quiz) void startNativeQuiz(native.revisionProposal.quiz);
  });
  const revisionQuestion = content.querySelector("[data-revision-question]");
  if (revisionQuestion) revisionQuestion.addEventListener("change", () => {
    const proposal = native.revisionProposal;
    if (!proposal) return;
    proposal.selectedIndex = Number(revisionQuestion.value);
    proposal.status = "offered";
    proposal.message = "";
    proposal.retryable = false;
    proposal.quiz = null;
    proposal.resolution = null;
    proposal.offline = false;
    proposal.expiresAt = null;
    renderNativeContent();
  });
  const revisionDismiss = content.querySelector("[data-revision-dismiss]");
  if (revisionDismiss) revisionDismiss.addEventListener("click", () => {
    clearPendingRevision(localStorage, native.profile.profileId);
    native.revisionProposal = null;
    native.completedRevision = null;
    renderNativeContent();
  });
  native.photoController?.mount(content);
  const resume = pausedContainer.querySelector("#resume-quiz");
  if (resume) resume.addEventListener("click", () => { if (native.paused) void startNativeQuiz(native.paused.quiz, native.paused); });
  const abandon = pausedContainer.querySelector("#abandon-quiz");
  if (abandon) abandon.addEventListener("click", () => { void abandonNativeQuiz(); });
}

function revisionGrantError(result) {
  const error = new Error(result?.reason || "invalid offline revision authorization");
  error.code = result?.status === "expired"
    ? "REVISION_OFFLINE_GRANT_EXPIRED"
    : result?.status === "unauthorized" ? "REVISION_OFFLINE_GRANT_REQUIRED" : "REVISION_OFFLINE_GRANT_INVALID";
  error.retryable = false;
  return error;
}

async function verifyPreparedResolution(resolution, profileId, requireAuthorization) {
  const verification = await verifyRevisionResolution(resolution, {
    profileId,
    ...state.revisionKeyrings.verificationOptions(),
    requireAuthorization
  });
  if (verification.status !== "valid") throw revisionGrantError(verification);
  return verification;
}

async function resolvePreparedRevision(native, request, { offline = false } = {}) {
  const profileId = native.profile.profileId;
  assertProfileNotDeleted(profileId);
  const readVerifiedCache = async () => {
    assertProfileNotDeleted(profileId);
    const cached = readCachedRevisionResolution(localStorage, profileId, request);
    if (!cached) throw revisionGrantError({ status: "unauthorized", reason: "grant_missing" });
    const verification = await verifyPreparedResolution(cached, profileId, true);
    assertProfileNotDeleted(profileId);
    return { resolution: cached, verification, fromCache: true, duplicate: false };
  };
  if (!offline) {
    await state.revisionKeyrings.synchronize();
    assertProfileNotDeleted(profileId);
    state.revisionKeyrings.verificationOptions();
  }
  if (offline) return await readVerifiedCache();
  try {
    const result = await state.runtime.resolveRevisionResource(profileId, request);
    assertProfileNotDeleted(profileId);
    if (result.resolution?.status === "unavailable") {
      removeCachedRevisionResolution(localStorage, profileId, request);
      return { resolution: result.resolution, unavailable: true, fromCache: false, duplicate: result.duplicate };
    }
    const verification = await verifyPreparedResolution(result.resolution, profileId, false);
    assertProfileNotDeleted(profileId);
    const cacheStored = verification.offline
      ? writeCachedRevisionResolution(localStorage, profileId, request, result.resolution)
      : false;
    return {
      resolution: result.resolution,
      verification,
      fromCache: false,
      duplicate: result.duplicate,
      cacheStored
    };
  } catch (error) {
    if (error?.code === "PROFILE_DELETED" || profileDeleted(profileId)) throw error;
    if (error?.code === "NETWORK_UNAVAILABLE") return await readVerifiedCache();
    removeCachedRevisionResolution(localStorage, profileId, request);
    throw error;
  }
}

function proposalFromPending(native, pending) {
  const request = pending.request;
  const index = pending.sourcePayload.questions.findIndex(question =>
    question.questionId === request.questionId && question.questionVersion === request.questionVersion);
  return {
    source: pending.sourcePayload,
    items: [{
      index: Math.max(0, index),
      prompt: index >= 0 ? pending.sourcePayload.questions[index].q : "Question de ton activité précédente",
      request
    }],
    selectedIndex: 0,
    incorrectCount: 1,
    status: "offered",
    message: "",
    retryable: false,
    quiz: null,
    resolution: null,
    offline: false,
    expiresAt: null
  };
}

async function acceptNativeRevision(native) {
  const proposal = native.revisionProposal;
  if (!proposal || native.revisionBusy || state.activeProfileId !== native.profile.profileId) return;
  const selected = proposal.items?.[proposal.selectedIndex];
  if (!selected?.request) {
    proposal.status = "unavailable";
    proposal.message = "Aucune ressource préparée n’est associée à cette question. Aucune génération IA ne sera lancée.";
    proposal.retryable = false;
    renderNativeContent();
    return;
  }
  const generation = state.profileFlowGeneration;
  const profileId = native.profile.profileId;
  proposal.status = "loading";
  proposal.message = "Recherche de la ressource préparée et vérification de son autorisation…";
  proposal.retryable = false;
  proposal.quiz = null;
  proposal.resolution = null;
  proposal.offline = false;
  proposal.expiresAt = null;
  native.revisionBusy = true;
  renderNativeContent();
  try {
    assertProfileNotDeleted(profileId);
    if (!writePendingRevision(localStorage, profileId, selected.request, proposal.source)) {
      const error = new Error("revision recovery storage is unavailable");
      error.code = "REVISION_RECOVERY_STORAGE_UNAVAILABLE";
      throw error;
    }
    const outcome = await resolvePreparedRevision(native, selected.request, { offline: navigator.onLine === false });
    if (profileDeleted(profileId)) {
      await handleProfileDeleted(profileId);
      return;
    }
    if (generation !== state.profileFlowGeneration || state.native !== native || native.destroyed) return;
    clearPendingRevision(localStorage, profileId);
    if (outcome.unavailable) {
      proposal.status = "unavailable";
      proposal.message = "Aucune ressource préparée n’est disponible pour cette question. Aucune génération IA ne sera lancée ; tu peux poursuivre ton parcours normalement.";
      proposal.retryable = false;
      return;
    }
    proposal.resolution = outcome.resolution;
    proposal.quiz = ownedRevisionQuiz(outcome.resolution.revisionQuiz, profileId);
    proposal.status = "ready";
    proposal.offline = outcome.fromCache;
    proposal.expiresAt = outcome.verification.expiresAt || null;
    proposal.message = outcome.fromCache
      ? "Ta révision préparée est disponible depuis une copie locale autorisée, non revalidée pendant la coupure."
      : "Ta révision préparée est prête. Elle réutilise une ressource autorisée, sans appel IA ni quota.";
  } catch (error) {
    if (error?.code === "PROFILE_DELETED" || profileDeleted(profileId)) {
      await handleProfileDeleted(profileId);
      return;
    }
    if (generation !== state.profileFlowGeneration || state.native !== native || native.destroyed) return;
    const grantError = ["REVISION_OFFLINE_GRANT_REQUIRED", "REVISION_OFFLINE_GRANT_INVALID", "REVISION_OFFLINE_GRANT_EXPIRED"].includes(error?.code);
    proposal.status = error?.code === "NETWORK_UNAVAILABLE" || grantError ? "offline" : "error";
    proposal.retryable = error?.retryable === true || error?.code === "NETWORK_UNAVAILABLE" || grantError;
    proposal.message = revisionErrorMessage(error);
    if (!proposal.retryable) clearPendingRevision(localStorage, profileId);
  } finally {
    if (generation === state.profileFlowGeneration && state.native === native && !native.destroyed) {
      native.revisionBusy = false;
      renderNativeContent();
    }
  }
}

async function reconcilePendingRevision(native) {
  if (await stopNativeIfDeleted(native)) return;
  if (!native || native.destroyed || native.revisionBusy || native.revisionReconciling
    || state.activeProfileId !== native.profile.profileId) return;
  const pending = readPendingRevision(localStorage, native.profile.profileId);
  if (!pending) return;
  const currentRequest = native.revisionProposal?.items?.[native.revisionProposal?.selectedIndex]?.request;
  const sameRequest = currentRequest && revisionResourceRequestKey(currentRequest) === revisionResourceRequestKey(pending.request);
  native.revisionProposal = sameRequest ? native.revisionProposal : proposalFromPending(native, pending);
  native.revisionReconciling = true;
  renderNativeContent();
  try {
    await acceptNativeRevision(native);
  } finally {
    if (state.native === native && !native.destroyed) {
      native.revisionReconciling = false;
      renderNativeContent();
    }
  }
}

async function prepareNativeRevisionProposal(native) {
  if (native.revisionProposal || state.sessionClearError) return;
  if (readPendingRevision(localStorage, native.profile.profileId)) {
    await reconcilePendingRevision(native);
    return;
  }
  const completed = native.completedRevision;
  native.completedRevision = null;
  if (!completed || state.native !== native || native.destroyed) return;
  let source = completed.source;
  if (isOfficialCatalogueQuiz(completed.source)) {
    const revalidation = await revalidateOfficialQuiz(native.profile, completed.source);
    if (revalidation.status === "deleted" || profileDeleted(native.profile.profileId)) {
      await handleProfileDeleted(native.profile.profileId);
      return;
    }
    if (state.native !== native || native.destroyed) return;
    if (revalidation.status === "authorized") source = revalidation.quiz;
    else if (revalidation.status === "unauthorized") {
      native.notice = officialSessionNotice(revalidation.status);
      native.noticeKind = "error";
      renderNativeContent();
      return;
    }
  } else {
    source = native.quizzes.find(quiz => sameQuizIdentity(quiz, completed.source)) || completed.source;
  }
  const items = Array.isArray(completed.items) ? completed.items : [];
  native.revisionProposal = {
    source,
    items,
    selectedIndex: 0,
    incorrectCount: completed.incorrectCount,
    status: items.length ? "offered" : "unavailable",
    message: items.length ? "" : "Aucune ressource préparée n’est associée aux questions de cette activité. Aucune génération IA ne sera lancée.",
    retryable: false,
    quiz: null,
    resolution: null,
    offline: false,
    expiresAt: null
  };
  renderNativeContent();
}

function revisionRequestForQuiz(quiz) {
  const metadata = quiz?.revisionResource;
  const source = quiz?.revisionOf;
  if (quiz?.revisionResourceContractVersion !== 1 || !metadata || !source) return null;
  const request = {
    source: { quizId: source.quizId, quizVersion: source.quizVersion },
    questionId: metadata.sourceQuestionId,
    questionVersion: metadata.sourceQuestionVersion
  };
  return isValidRevisionResourceRequest(request) ? request : null;
}

async function resolveRevisionQuizForStart(native, quiz) {
  const request = revisionRequestForQuiz(quiz);
  if (!request) {
    const error = new Error("invalid revision resource identity");
    error.code = "REVISION_OFFLINE_GRANT_INVALID";
    throw error;
  }
  const outcome = await resolvePreparedRevision(native, request, { offline: navigator.onLine === false });
  if (outcome.unavailable) {
    const error = new Error("revision resource is unavailable");
    error.code = "REVISION_RESOURCE_NOT_AUTHORIZED";
    throw error;
  }
  const resolved = outcome.resolution.revisionQuiz;
  if (resolved.quizId !== quiz.quizId || resolved.quizVersion !== quiz.quizVersion) {
    const error = new Error("revision quiz version changed");
    error.code = "REVISION_QUIZ_VERSION_CHANGED";
    throw error;
  }
  return { quiz: ownedRevisionQuiz(resolved, native.profile.profileId), outcome };
}

function clearNativeTransfer(native) {
  if (native) native.transfer = null;
  const host = app.querySelector("[data-transfer-host]");
  if (host) {
    host.hidden = true;
    host.replaceChildren();
  }
}

function authoritativeSessionState(native, sessionState) {
  if (!sessionState || !native.activeQuiz) return sessionState;
  const identity = quiz => JSON.stringify([quiz?.quizId || quiz?.id || null, quiz?.quizVersion || null]);
  if (identity(sessionState.quiz) !== identity(native.activeQuiz)) return null;
  const merged = { ...sessionState, quiz: native.activeQuiz };
  return isValidSessionState(merged) ? merged : null;
}

function destroyNativeIframe(native) {
  if (!native) return;
  clearNativeTransfer(native);
  native.activeQuiz = null;
  native.activeStartId = null;
  native.iframe = null;
  native.helloReceived = false;
  native.pendingCommand = null;
  const host = app.querySelector("[data-game-host]");
  if (host) {
    host.replaceChildren();
    host.hidden = true;
  }
}

function ensureNativeIframe(native) {
  if (native.iframe?.isConnected) return native.iframe;
  const host = app.querySelector("[data-game-host]");
  if (!host) throw new Error("Game host is unavailable");
  const iframe = document.createElement("iframe");
  iframe.className = "game-frame";
  iframe.title = `Flam’Quiz pour ${native.profile.displayName}`;
  iframe.src = `/legacy/index.html?profileId=${encodeURIComponent(native.profile.profileId)}&native=1`;
  iframe.referrerPolicy = "no-referrer";
  native.iframe = iframe;
  native.helloReceived = false;
  native.pendingCommand = null;
  host.replaceChildren(iframe);
  host.hidden = false;
  return iframe;
}

function postNativeCommand(native, type, payload) {
  if (profileDeleted(native.profile.profileId)) {
    void handleProfileDeleted(native.profile.profileId);
    return false;
  }
  const message = createSessionMessage(type, native.profile.profileId, payload);
  if (!parseSessionMessage(message)) {
    native.notice = "Ce quiz ne peut pas être ouvert : son contenu est invalide.";
    native.noticeKind = "error";
    native.view = "home";
    renderNativeContent();
    return false;
  }
  const iframe = ensureNativeIframe(native);
  if (native.helloReceived) iframe.contentWindow?.postMessage(message, window.location.origin);
  else native.pendingCommand = message;
  return true;
}

function evaluateNativeTransfer(native, selectedIndex) {
  const transfer = native.transfer;
  if (!transfer || transfer.selectedIndex !== null) return;
  const result = resolveAnswerFeedback(transfer.question.transferCheck, selectedIndex);
  transfer.selectedIndex = selectedIndex;
  const host = app.querySelector("[data-transfer-host]");
  for (const button of host.querySelectorAll("[data-transfer-choice]")) button.disabled = true;
  const feedback = host.querySelector("[data-transfer-feedback]");
  feedback.hidden = false;
  feedback.dataset.transferCorrect = String(result.correct);
  feedback.textContent = `${result.correct ? "Bravo !" : `Pas tout à fait. La bonne réponse est : ${result.correctAnswer}.`} ${result.explanation}`;
  const continueButton = host.querySelector("[data-transfer-continue]");
  continueButton.hidden = false;
  continueButton.focus();
}

function completeNativeTransfer(native) {
  const transfer = native.transfer;
  if (!transfer || transfer.selectedIndex === null) return;
  const sent = postNativeCommand(native, SESSION_MESSAGE_TYPES.TRANSFER_COMPLETE, {
    startId: transfer.startId,
    questionIndex: transfer.questionIndex,
    questionId: transfer.questionId,
    transferId: transfer.transferId
  });
  if (sent) clearNativeTransfer(native);
}

function showNativeTransfer(native, message) {
  clearNativeTransfer(native);
  const question = native.activeQuiz?.questions?.[message.questionIndex];
  const current = state.currentQuizState;
  if (!question || native.activeStartId !== message.startId || question.questionId !== message.questionId
    || question.transferCheck?.id !== message.transferId || current?.questionIndex !== message.questionIndex
    || current.answers[message.questionIndex] === null || current.answers[message.questionIndex] === undefined) return;
  const check = getNearTransferCheck(question);
  if (!check || check.prompt.id !== message.transferId) return;
  const host = app.querySelector("[data-transfer-host]");
  if (!host) return;
  native.transfer = { ...message, question, selectedIndex: null };
  const panel = document.createElement("section");
  panel.className = "panel native-transfer";
  panel.dataset.transferQuestion = message.questionId;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-label", "Question de transfert");
  const title = document.createElement("h2");
  title.textContent = "Pour aller plus loin";
  const prompt = document.createElement("p");
  prompt.dataset.transferPrompt = "";
  prompt.textContent = check.prompt.q;
  const choices = document.createElement("div");
  choices.className = "native-transfer-choices";
  check.prompt.choices.forEach((choice, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "secondary";
    button.dataset.transferChoice = String(index);
    button.textContent = choice;
    button.addEventListener("click", () => evaluateNativeTransfer(native, index));
    choices.append(button);
  });
  const feedback = document.createElement("p");
  feedback.dataset.transferFeedback = "";
  feedback.setAttribute("aria-live", "polite");
  feedback.hidden = true;
  const continueButton = document.createElement("button");
  continueButton.type = "button";
  continueButton.className = "primary";
  continueButton.dataset.transferContinue = "";
  continueButton.textContent = "Continuer";
  continueButton.hidden = true;
  continueButton.addEventListener("click", () => completeNativeTransfer(native));
  panel.append(title, prompt, choices, feedback, continueButton);
  host.replaceChildren(panel);
  host.hidden = false;
  choices.querySelector("button")?.focus();
}

function scheduleNativeSave(native) {
  const current = state.currentQuizState;
  if (profileDeleted(native.profile.profileId)) {
    void handleProfileDeleted(native.profile.profileId);
    return;
  }
  if (!current || state.native !== native || state.activeProfileId !== native.profile.profileId) return;
  const json = JSON.stringify(current);
  if (json === state.lastSessionSaveJson) return;
  state.lastSessionSaveJson = json;
  native.saveChain = native.saveChain.then(() => native.session.pause(current)).catch(() => {});
}

function visibleNativeQuizzes(quizzes) {
  return quizzes.filter(quiz => quiz.quizType !== "revision" || quiz.revisionResource === undefined);
}

async function refreshNativeData(native) {
  const profileId = native.profile.profileId;
  if (await stopNativeIfDeleted(native)) return;
  if (state.native !== native || native.destroyed || state.activeProfileId !== profileId) return;
  const [snapshotResult, documentsResult] = await Promise.allSettled([
    state.runtime.getProfileSnapshot(profileId, "m153"),
    state.runtime.getProfileDocuments(profileId)
  ]);
  if (await stopNativeIfDeleted(native)) return;
  if (state.native !== native || native.destroyed || state.activeProfileId !== profileId) return;
  if (snapshotResult.status === "fulfilled") {
    try {
      const snapshot = await validateServerSnapshot(snapshotResult.value?.snapshot, {
        familyId: activeFamilyId(),
        profileId
      });
      if (await stopNativeIfDeleted(native)) return;
      if (profileDeleted(profileId)) { await handleProfileDeleted(profileId); return; }
      const validated = validateCertifiedProgression(snapshot.data.progression);
      if (!validated) throw new TypeError("Server progression payload is invalid");
      native.projection = validated;
      native.projectionSource = "fresh";
      writeCertifiedProjection(localStorage, profileId, validated.progression, {
        revision: snapshot.revision,
        payloadHash: snapshot.payloadHash
      });
    } catch (error) {
      if (error?.code === "PROFILE_DELETED" || profileDeleted(profileId)) {
        await handleProfileDeleted(profileId);
        return;
      }
      if (profileDeleted(profileId)) { await handleProfileDeleted(profileId); return; }
      native.projection = readCertifiedProjection(localStorage, profileId);
      native.projectionSource = native.projection ? "cache" : "unavailable";
    }
  } else {
    if (profileDeleted(profileId)) { await handleProfileDeleted(profileId); return; }
    native.projection = readCertifiedProjection(localStorage, profileId);
    native.projectionSource = native.projection ? "cache" : "unavailable";
  }
  if (await stopNativeIfDeleted(native)) return;
  if (documentsResult.status === "fulfilled") {
    try {
      if (profileDeleted(profileId)) { await handleProfileDeleted(profileId); return; }
      const normalized = normalizeQuizDocuments(documentsResult.value, profileId);
      native.quizzes = visibleNativeQuizzes(normalized.quizzes);
      native.invalidQuizCount = normalized.invalidCount;
      native.quizSource = "fresh";
      writeNativeQuizCache(localStorage, profileId, native.quizzes);
    } catch (error) {
      if (error?.code === "PROFILE_DELETED" || profileDeleted(profileId)) {
        await handleProfileDeleted(profileId);
        return;
      }
      const cached = readNativeQuizCache(localStorage, profileId);
      native.quizzes = visibleNativeQuizzes(cached?.quizzes || []);
      native.quizSource = cached ? "cache" : "unavailable";
    }
  } else {
    if (profileDeleted(profileId)) { await handleProfileDeleted(profileId); return; }
    const cached = readNativeQuizCache(localStorage, profileId);
    native.quizzes = visibleNativeQuizzes(cached?.quizzes || []);
    native.quizSource = cached ? "cache" : "unavailable";
  }
  if (await stopNativeIfDeleted(native)) return;
  renderNativeContent();
}

async function revalidateOfficialQuiz(profile, identity) {
  if (profileDeleted(profile.profileId)) return { status: "deleted", quiz: null };
  try {
    const response = await state.runtime.getProfileCatalogueQuizzes(profile.profileId);
    if (profileDeleted(profile.profileId)) return { status: "deleted", quiz: null };
    const normalized = normalizeCatalogueQuizzesResponse(response, profile.profileId, profile.level);
    const quiz = findAuthorizedOfficialQuiz(normalized.quizzes, identity);
    return quiz ? { status: "authorized", quiz } : { status: "unauthorized", quiz: null };
  } catch (error) {
    if (profileDeleted(profile.profileId) || error?.code === "PROFILE_DELETED") return { status: "deleted", quiz: null };
    return { status: "unavailable", quiz: null };
  }
}

function officialSessionNotice(status) {
  if (status === "unauthorized") return "Ce quiz officiel n’est plus autorisé. Il ne sera pas rouvert ; les résultats déjà enregistrés sont conservés.";
  if (status === "invalid") return "Cette session officielle est illisible ou ne correspond plus au contenu autorisé. Elle ne sera pas rouverte.";
  return "L’autorisation de ce quiz officiel ne peut pas être revalidée. Aucun contenu officiel n’est ouvert ; réessaie lorsque la connexion sera rétablie.";
}

async function hideOfficialSession(native, status, { clearSession = false } = {}) {
  if (clearSession) {
    native.saveChain = native.saveChain.then(() => native.session.clear()).catch(() => {});
    await native.saveChain;
  }
  native.paused = null;
  state.currentQuizState = null;
  state.lastSessionSaveJson = "";
  native.notice = officialSessionNotice(status);
  native.noticeKind = "error";
  destroyNativeIframe(native);
}

async function startNativeQuiz(quiz, resumeState = null) {
  const native = state.native;
  if (await stopNativeIfDeleted(native)) return;
  if (!native || native.destroyed || native.startingOfficial) return;
  if (native.paused && !resumeState) {
    native.notice = "Reprends ou abandonne le quiz en pause avant d’en ouvrir un autre.";
    native.noticeKind = "error";
    renderNativeContent();
    return;
  }
  if (resumeState) {
    if (!isValidSessionState(resumeState) || resumeState.status !== "active"
      || resumeState.profileId !== native.profile.profileId || !isValidQuizForStart(resumeState.quiz)
      || (resumeState.quiz.profileId !== undefined && resumeState.quiz.profileId !== native.profile.profileId)) {
      native.notice = "Cette ancienne session est illisible. Elle est conservée sans être lancée.";
      native.noticeKind = "error";
      renderNativeContent();
      return;
    }
  } else if (!isValidQuizForStart(quiz) || quiz.profileId !== native.profile.profileId) {
    native.notice = "Ce quiz est incomplet ou illisible. Il n’a pas été modifié.";
    native.noticeKind = "error";
    renderNativeContent();
    return;
  }
  const officialIdentity = resumeState?.quiz || quiz;
  if (isOfficialCatalogueQuiz(officialIdentity)) {
    const generation = state.profileFlowGeneration;
    native.startingOfficial = true;
    let revalidation;
    try {
      revalidation = await revalidateOfficialQuiz(native.profile, officialIdentity);
    } finally {
      native.startingOfficial = false;
    }
    if (revalidation.status === "deleted" || profileDeleted(native.profile.profileId)) {
      await handleProfileDeleted(native.profile.profileId);
      return;
    }
    if (generation !== state.profileFlowGeneration || state.native !== native || native.destroyed) return;
    if (revalidation.status !== "authorized") {
      await hideOfficialSession(native, revalidation.status, {
        clearSession: Boolean(resumeState) && revalidation.status === "unauthorized"
      });
      if (generation === state.profileFlowGeneration && state.native === native && !native.destroyed) {
        native.view = "home";
        renderNativeContent();
      }
      return;
    }
    if (resumeState) {
      resumeState = restoreAuthorizedOfficialSession(resumeState, revalidation.quiz);
      if (!resumeState) {
        await hideOfficialSession(native, "invalid", { clearSession: true });
        if (generation === state.profileFlowGeneration && state.native === native && !native.destroyed) {
          native.view = "home";
          renderNativeContent();
        }
        return;
      }
    } else {
      quiz = revalidation.quiz;
    }
  }
  let revisionNotice = "";
  if (officialIdentity.revisionResource !== undefined) {
    const generation = state.profileFlowGeneration;
    native.startingOfficial = true;
    try {
      const resolved = await resolveRevisionQuizForStart(native, officialIdentity);
      if (profileDeleted(native.profile.profileId)) {
        await handleProfileDeleted(native.profile.profileId);
        return;
      }
      if (generation !== state.profileFlowGeneration || state.native !== native || native.destroyed) return;
      if (resumeState) resumeState = { ...resumeState, quiz: resolved.quiz };
      else quiz = resolved.quiz;
      if (resolved.outcome.fromCache) {
        const expiry = resolved.outcome.verification.expiresAt
          ? new Date(resolved.outcome.verification.expiresAt).toLocaleString("fr-FR") : "";
        revisionNotice = `Copie de révision autorisée jusqu’au ${expiry}, non revalidée pendant la coupure. Les révocations serveur seront prioritaires au retour réseau.`;
      }
    } catch (error) {
      if (error?.code === "PROFILE_DELETED" || profileDeleted(native.profile.profileId)) {
        await handleProfileDeleted(native.profile.profileId);
        return;
      }
      if (generation !== state.profileFlowGeneration || state.native !== native || native.destroyed) return;
      native.notice = revisionErrorMessage(error);
      native.noticeKind = "error";
      native.view = "home";
      renderNativeContent();
      return;
    } finally {
      native.startingOfficial = false;
    }
  }
  if (profileDeleted(native.profile.profileId)) {
    await handleProfileDeleted(native.profile.profileId);
    return;
  }
  native.notice = revisionNotice;
  native.view = "game";
  native.revisionProposal = null;
  native.completedRevision = null;
  native.dismissedRevisionId = null;
  native.revisionMistakeQuestions = new Set();
  native.activeQuiz = resumeState ? resumeState.quiz : quiz;
  if (resumeState) trackNativeRevisionMistakes(native, resumeState);
  native.activeStartId = createNativeStartId();
  clearNativeTransfer(native);
  state.currentQuizState = resumeState;
  state.lastSessionSaveJson = resumeState ? JSON.stringify(resumeState) : "";
  renderNativeContent();
  const started = resumeState
    ? postNativeCommand(native, SESSION_MESSAGE_TYPES.RESUME, {
        state: resumeState,
        startId: native.activeStartId,
        startVersion: startVersionForQuiz(resumeState.quiz)
      })
    : postNativeCommand(native, SESSION_MESSAGE_TYPES.START, {
        startVersion: startVersionForQuiz(quiz),
        startId: native.activeStartId,
        quiz
      });
  if (!started) destroyNativeIframe(native);
}

async function pauseNativeGame(native) {
  if (!native || native.view !== "game") return;
  const generation = state.profileFlowGeneration;
  const iframe = native.iframe;
  if (iframe) {
    const finalState = await requestSessionSnapshot(iframe, native.profile.profileId);
    if (profileDeleted(native.profile.profileId)) {
      await handleProfileDeleted(native.profile.profileId);
      return;
    }
    if (generation !== state.profileFlowGeneration || state.native !== native) return;
    if (finalState && isValidSessionState(finalState) && finalState.profileId === native.profile.profileId) {
      const authoritative = authoritativeSessionState(native, finalState);
      if (authoritative) state.currentQuizState = authoritative;
    }
  }
  const current = state.currentQuizState;
  if (current && JSON.stringify(current) !== state.lastSessionSaveJson) {
    state.lastSessionSaveJson = JSON.stringify(current);
    native.saveChain = native.saveChain.then(() => native.session.pause(current)).catch(error => {
      native.notice = "La sauvegarde distante a échoué. La copie locale est conservée.";
      native.noticeKind = "error";
      return error;
    });
  }
  await native.saveChain;
  if (generation !== state.profileFlowGeneration || state.native !== native) return;
  native.paused = state.currentQuizState;
  destroyNativeIframe(native);
}

async function showNativeView(view, refresh = false) {
  const native = state.native;
  if (!native || native.destroyed) return;
  const generation = state.profileFlowGeneration;
  if (native.view === "game" && view !== "game") await pauseNativeGame(native);
  if (generation !== state.profileFlowGeneration || state.native !== native || native.destroyed) return;
  native.view = view;
  native.notice = "";
  renderNativeContent();
  if (view === "catalogue") await refreshNativeCatalogue(native);
  else if (refresh) await refreshNativeData(native);
}

async function finishNativeReturn(native) {
  if (state.native !== native || native.destroyed) return;
  const generation = state.profileFlowGeneration;
  if (state.sessionClearPromise) await state.sessionClearPromise;
  if (generation !== state.profileFlowGeneration || state.native !== native || native.destroyed) return;
  state.currentQuizState = null;
  state.lastSessionSaveJson = "";
  native.paused = null;
  destroyNativeIframe(native);
  native.view = "home";
  renderNativeContent();
  await refreshNativeData(native);
  await prepareNativeRevisionProposal(native);
}

async function abandonNativeQuiz() {
  const native = state.native;
  if (!native || native.destroyed) return;
  const generation = state.profileFlowGeneration;
  state.currentQuizState = null;
  state.lastSessionSaveJson = "";
  await native.saveChain;
  if (generation !== state.profileFlowGeneration || state.native !== native || native.destroyed) return;
  try {
    await native.session.clear();
    if (generation !== state.profileFlowGeneration || state.native !== native || native.destroyed) return;
    native.paused = null;
    native.notice = "";
  } catch {
    if (generation !== state.profileFlowGeneration || state.native !== native || native.destroyed) return;
    native.notice = SESSION_CLEAR_ERROR_MESSAGE;
    native.noticeKind = "error";
  }
  destroyNativeIframe(native);
  native.view = "home";
  renderNativeContent();
  await refreshNativeData(native);
}

function onNativeSessionMessage(event, native) {
  if (profileDeleted(native.profile.profileId)) {
    void handleProfileDeleted(native.profile.profileId);
    return;
  }
  if (state.native !== native || native.destroyed || !native.iframe) return;
  const message = acceptParentSessionMessage(event, {
    iframeWindow: native.iframe.contentWindow,
    origin: window.location.origin,
    activeProfileId: native.profile.profileId
  });
  if (!message) return;
  if (message.type === SESSION_MESSAGE_TYPES.HELLO) {
    if (message.ready === false) {
      destroyNativeIframe(native);
      native.view = "home";
      native.notice = "Le lecteur n’a pas pu s’initialiser. Ta progression et tes quiz restent conservés.";
      native.noticeKind = "error";
      renderNativeContent();
      return;
    }
    native.helloReceived = true;
    const pending = native.pendingCommand;
    native.pendingCommand = null;
    if (pending) native.iframe?.contentWindow?.postMessage(pending, window.location.origin);
    return;
  }
  if (message.type === SESSION_MESSAGE_TYPES.STATE) {
    const authoritative = authoritativeSessionState(native, message.state);
    if (!authoritative) return;
    state.currentQuizState = authoritative;
    trackNativeRevisionMistakes(native, authoritative);
    scheduleNativeSave(native);
    return;
  }
  if (message.type === SESSION_MESSAGE_TYPES.TRANSFER_REQUEST) {
    showNativeTransfer(native, message);
    return;
  }
  if (message.type === SESSION_MESSAGE_TYPES.END) {
    captureCompletedRevision(native, message.outcome);
    clearNativeTransfer(native);
    state.currentQuizState = null;
    state.lastSessionSaveJson = "";
    native.paused = null;
    state.sessionClearError = null;
    const generation = state.profileFlowGeneration;
    state.sessionClearPromise = native.saveChain.then(() => {
      if (state.native !== native || native.destroyed || generation !== state.profileFlowGeneration) {
        return { cancelled: true };
      }
      return native.session.clear();
    }).catch(error => {
      if (state.native !== native || native.destroyed || generation !== state.profileFlowGeneration) return error;
      state.sessionClearError = error;
      native.notice = SESSION_CLEAR_ERROR_MESSAGE;
      native.noticeKind = "error";
      renderNativeContent();
      return error;
    });
    return;
  }
  if (message.type === SESSION_MESSAGE_TYPES.HOME) void finishNativeReturn(native);
}

async function leaveNativeSpace() {
  const native = state.native;
  const generation = state.profileFlowGeneration;
  // Invalider immédiatement les rafraîchissements et événements du profil quitté.
  if (native) native.destroyed = true;
  native?.photoController?.destroy();
  if (native?.view === "game") await pauseNativeGame(native);
  if (generation !== state.profileFlowGeneration || state.native !== native) return;
  if (native) await native.saveChain;
  if (generation !== state.profileFlowGeneration || state.native !== native) return;
  detachSessionListener();
  state.activeBridge?.dispose?.();
  state.activeBridge = null;
  delete window.__FLAMQUIZ_COMPAT__;
  state.activeProfileId = null;
  state.quizSession = null;
  state.currentQuizState = null;
  state.lastSessionSaveJson = "";
}

async function enterChildSpace(profile, pinClient, generation = ++state.profileFlowGeneration) {
  if (generation !== state.profileFlowGeneration) return;
  const familyId = state.familySnapshot?.data?.familyId;
  if (!familyId || !profile?.profileId || profile.status !== "active") {
    status("Ce profil n’est pas disponible.", "error");
    return;
  }
  if (isProfileDeletedLocally(localStorage, familyId, profile.profileId)) {
    status("Ce profil a été supprimé par le parent.", "error");
    return;
  }
  if (state.revisionKeyrings?.enabled && "serviceWorker" in navigator) {
    try { await navigator.serviceWorker.register("/legacy/revision-legacy-sw.js", { scope: "/legacy/" }); } catch {}
  }
  if (generation !== state.profileFlowGeneration) return;
  if (profileDeleted(profile.profileId, familyId)) {
    await handleProfileDeleted(profile.profileId);
    return;
  }
  detachSessionListener();
  state.activeBridge?.dispose?.();
  state.activeProfileId = profile.profileId;
  const bridge = createClaudeCompatibility({
    runtime: state.runtime,
    familyId,
    profileId: profile.profileId,
    onAiQuotaChange: updateAiQuotaPanel,
    onProfileDeleted: handleProfileDeleted
  });
  state.activeBridge = bridge;
  window.__FLAMQUIZ_COMPAT__ = bridge;
  void window.__FLAMQUIZ_COMPAT__.syncPendingCompletions().catch(() => {});
  const session = createQuizSessionStore({
    runtime: state.runtime,
    profileId: profile.profileId,
    storage: createBrowserPinStorage(),
    familyId,
    deletionStorage: localStorage,
    onProfileDeleted: handleProfileDeleted
  });
  state.quizSession = session;
  state.currentQuizState = null;
  state.lastSessionSaveJson = "";
  let paused = null;
  try { paused = await session.resume(); } catch { paused = null; }
  let pausedNotice = "";
  if (paused && isOfficialCatalogueQuiz(paused.quiz)) {
    const revalidation = await revalidateOfficialQuiz(profile, paused.quiz);
    if (revalidation.status === "authorized") {
      const restored = restoreAuthorizedOfficialSession(paused, revalidation.quiz);
      if (restored) paused = restored;
      else {
        paused = null;
        pausedNotice = officialSessionNotice("invalid");
        try { await session.clear(); } catch {}
      }
    } else {
      paused = null;
      pausedNotice = officialSessionNotice(revalidation.status);
      if (revalidation.status === "unauthorized") {
        try { await session.clear(); } catch {}
      }
    }
  }
  // Un changement de profil plus récent invalide entièrement cette ouverture asynchrone.
  if (generation !== state.profileFlowGeneration) {
    if (state.quizSession === session) state.quizSession = null;
    if (state.activeBridge === bridge) {
      bridge.dispose?.();
      state.activeBridge = null;
      if (window.__FLAMQUIZ_COMPAT__ === bridge) delete window.__FLAMQUIZ_COMPAT__;
    }
    if (state.activeProfileId === profile.profileId) state.activeProfileId = null;
    return;
  }
  if (profileDeleted(profile.profileId, familyId)) {
    await handleProfileDeleted(profile.profileId);
    return;
  }
  const validPaused = paused && isValidSessionState(paused) && paused.status === "active"
    && paused.profileId === profile.profileId && isValidQuizForStart(paused.quiz) ? paused : null;
  const cachedProjection = readCertifiedProjection(localStorage, profile.profileId);
  const cachedQuizzes = readNativeQuizCache(localStorage, profile.profileId);
  const cachedCatalogue = readNativeCatalogueCache(localStorage, profile.profileId, profile.level);
  const native = {
    profile,
    pinClient,
    session,
    view: "home",
    destroyed: false,
    projection: cachedProjection,
    projectionSource: cachedProjection ? "cache" : "loading",
    quizzes: visibleNativeQuizzes(cachedQuizzes?.quizzes || []),
    quizSource: cachedQuizzes ? "cache" : "loading",
    catalogue: cachedCatalogue,
    catalogueSource: cachedCatalogue ? "cache" : "loading",
    catalogueQuizzes: [],
    catalogueQuizSource: "loading",
    catalogueMount: null,
    invalidQuizCount: 0,
    paused: validPaused,
    iframe: null,
    activeQuiz: null,
    activeStartId: null,
    transfer: null,
    revisionMistakeQuestions: new Set(),
    completedRevision: null,
    revisionProposal: null,
    revisionBusy: false,
    revisionReconciling: false,
    dismissedRevisionId: null,
    helloReceived: false,
    pendingCommand: null,
    saveChain: Promise.resolve(),
    photoController: null,
    notice: pausedNotice || (paused && !validPaused ? "Une ancienne session illisible a été conservée sans être lancée." : ""),
    noticeKind: pausedNotice || (paused && !validPaused) ? "error" : ""
  };
  state.native = native;
  shell(`<section class="game-shell native-shell" data-screen="child-space" data-active-profile="${escapeText(profile.profileId)}">
    <header class="game-toolbar native-toolbar">
      <div class="native-brand"><img src="/illustrations/logo.webp" alt=""><strong>Flam’Quiz</strong></div>
      <span class="game-profile" data-native-profile>${escapeText(profile.displayName)} · Niveau ${escapeText(profile.level || "non renseigné")}</span>
      <div class="native-toolbar-actions">
        <button class="secondary" id="switch-profile" type="button">${state.access?.kind === "guest" ? "← Espace invité" : "← Changer de profil"}</button>
        ${state.access?.kind === "guest" ? '<button class="link-button small" id="guest-conversion-game" type="button">Compte adulte</button>' : '<button class="link-button small" id="pin-settings" type="button">Code PIN</button>'}
      </div>
    </header>
    <nav class="native-nav" aria-label="Navigation enfant">
      <button type="button" class="secondary" data-native-nav="home">Accueil</button>
      <button type="button" class="secondary" data-native-nav="quizzes">Mes quiz / Révisions</button>
      <button type="button" class="secondary" data-native-nav="progression">Progression</button>
      <button type="button" class="secondary" data-native-nav="catalogue">Catalogue</button>
    </nav>
    <div class="native-quota-panel">${aiQuotaPanel()}</div>
    <div class="native-game-bar" data-native-game-bar hidden><span data-game-notice>Lecteur de quiz</span><button class="secondary" id="native-game-home" type="button">Sauvegarder et revenir à l’accueil</button></div>
    <main class="native-main"><div data-paused-container></div><div data-native-content></div></main>
    <div class="game-host" data-game-host hidden></div>
    <div class="native-transfer-host" data-transfer-host hidden></div>
  </section>`);
  app.querySelector("#switch-profile").addEventListener("click", () => switchProfile(profile, pinClient));
  const pinSettings = app.querySelector("#pin-settings");
  if (pinSettings) pinSettings.addEventListener("click", async () => {
    const generation = ++state.profileFlowGeneration;
    pinSettings.disabled = true;
    await leaveNativeSpace();
    if (generation !== state.profileFlowGeneration) return;
    renderPinSettings(profile, pinClient, "", generation);
  });
  const guestConversion = app.querySelector("#guest-conversion-game");
  if (guestConversion) guestConversion.addEventListener("click", async () => {
    const generation = ++state.profileFlowGeneration;
    guestConversion.disabled = true;
    await leaveNativeSpace();
    if (generation !== state.profileFlowGeneration) return;
    if (state.access?.state === "adult_conversion_pending_email_confirmation" && state.conversionIntentId) void handleConversionIntent(state.conversionIntentId);
    else renderGuestConversion();
  });
  for (const button of app.querySelectorAll("[data-native-nav]")) {
    button.addEventListener("click", () => { void showNativeView(button.dataset.nativeNav); });
  }
  app.querySelector("#native-game-home").addEventListener("click", () => { void showNativeView("home", true); });
  const listener = event => onNativeSessionMessage(event, native);
  window.addEventListener("message", listener);
  state.sessionListener = listener;
  state.sessionOnlineListener = () => {
    void native.photoController?.recover();
    void session.resume().then(latest => {
      if (profileDeleted(profile.profileId)) {
        void handleProfileDeleted(profile.profileId);
        return;
      }
      if (state.native !== native || native.destroyed) return;
      if (latest && isValidSessionState(latest) && latest.status === "active" && latest.profileId === profile.profileId && isValidQuizForStart(latest.quiz)) {
        native.paused = latest;
        if (native.view !== "game") renderNativeContent();
      }
    }).catch(() => {});
    void refreshNativeData(native);
    void reconcilePendingRevision(native);
    if (native.view === "catalogue") void refreshNativeCatalogue(native);
  };
  window.addEventListener("online", state.sessionOnlineListener);
  native.photoController = createNativePhotoController({
    profile,
    familyId,
    runtime: state.runtime,
    bridge,
    isCurrent: () => generation === state.profileFlowGeneration && state.native === native
      && !native.destroyed && state.activeProfileId === profile.profileId,
    onChange: () => renderNativeContent(),
    onQuizReady: () => { void refreshNativeData(native); },
    onStartQuiz: quiz => { void startNativeQuiz(quiz); },
    onQuotaRefresh: () => refreshAiQuota(profile.profileId),
    onProfileDeleted: handleProfileDeleted
  });
  renderNativeContent();
  void refreshNativeData(native);
  void refreshAiQuota(profile.profileId);
  void native.photoController.recover();
  void reconcilePendingRevision(native);
}

function detachSessionListener() {
  if (state.sessionListener) {
    window.removeEventListener("message", state.sessionListener);
    state.sessionListener = null;
  }
  if (state.sessionOnlineListener) {
    window.removeEventListener("online", state.sessionOnlineListener);
    state.sessionOnlineListener = null;
  }
  if (state.native) {
    state.native.destroyed = true;
    state.native.photoController?.destroy();
    destroyNativeCatalogue(state.native);
    destroyNativeIframe(state.native);
    state.native = null;
  }
}

// Demande à l'iframe son état exact avant un changement de profil (fiabilise la toute dernière réponse).
function requestSessionSnapshot(iframe, profileId, timeoutMs = 800) {
  return new Promise(resolve => {
    if (!iframe?.contentWindow) { resolve(null); return; }
    const timer = setTimeout(() => {
      window.removeEventListener("message", onState);
      resolve(null);
    }, timeoutMs);
    function onState(event) {
      const message = acceptParentSessionMessage(event, {
        iframeWindow: iframe.contentWindow,
        origin: window.location.origin,
        activeProfileId: profileId
      });
      if (message?.type !== SESSION_MESSAGE_TYPES.STATE) return;
      clearTimeout(timer);
      window.removeEventListener("message", onState);
      resolve(message.state);
    }
    window.addEventListener("message", onState);
    try {
      iframe.contentWindow.postMessage(
        createSessionMessage(SESSION_MESSAGE_TYPES.SNAPSHOT_REQUEST, profileId),
        window.location.origin
      );
    } catch {
      clearTimeout(timer);
      window.removeEventListener("message", onState);
      resolve(null);
    }
  });
}

async function switchProfile(profile, pinClient) {
  if (state.native?.destroyed) return;
  const generation = ++state.profileFlowGeneration;
  // Pause durable du quiz en cours, attribuée au profil d'origine (DEC-032, arbitrage 5).
  if (state.sessionClearPromise) {
    await state.sessionClearPromise;
    if (generation !== state.profileFlowGeneration) return;
    state.sessionClearPromise = null;
  }
  const session = state.quizSession;
  const iframe = app.querySelector("iframe.game-frame");
  if (session && iframe) {
    try {
      const finalState = await requestSessionSnapshot(iframe, profile.profileId);
      if (generation !== state.profileFlowGeneration) return;
      if (finalState && isValidSessionState(finalState) && finalState.profileId === profile.profileId
          && state.activeProfileId === profile.profileId) state.currentQuizState = finalState;
    } catch { /* on conserve le dernier état reçu */ }
    if (generation !== state.profileFlowGeneration) return;
  }
  if (session && state.currentQuizState
      && JSON.stringify(state.currentQuizState) !== state.lastSessionSaveJson) {
    try { await session.pause(state.currentQuizState); } catch { /* la copie locale reste */ }
    if (generation !== state.profileFlowGeneration) return;
  }
  state.currentQuizState = null;
  state.lastSessionSaveJson = "";
  if (state.native) await state.native.saveChain;
  if (generation !== state.profileFlowGeneration) return;
  detachSessionListener();
  pinClient?.switchContext();
  state.activeBridge?.dispose?.();
  state.activeBridge = null;
  delete window.__FLAMQUIZ_COMPAT__;
  state.activeProfileId = null;
  state.quizSession = null;
  try { await refreshFamily({ isCurrent: () => generation === state.profileFlowGeneration }); } catch { }
  if (generation !== state.profileFlowGeneration) return;
  const message = state.sessionClearError ? SESSION_CLEAR_ERROR_MESSAGE : "";
  state.sessionClearError = null;
  if (state.access?.kind === "guest") renderGuest(message);
  else renderProfilePicker(message);
}

function renderPinSettings(profile, pinClient, message = "", generation = ++state.profileFlowGeneration) {
  pinClient.getState().then(pinState => {
    if (generation !== state.profileFlowGeneration) return;
    shell(`${brand()}
      <section class="panel" data-screen="pin-settings">
        <h2>Code PIN de ${escapeText(profile.displayName)}</h2>
        ${pinState.pinEnabled ? `
          <form class="form" id="pin-change-form">
            <label>Code actuel<input name="currentPin" type="password" inputmode="numeric" required maxlength="6"></label>
            <label>Nouveau code (4 à 6 chiffres)<input name="newPin" type="password" inputmode="numeric" required maxlength="6"></label>
            <label>Confirmer le nouveau code<input name="confirmNewPin" type="password" inputmode="numeric" required maxlength="6"></label>
            <button class="primary" type="submit">Modifier le code</button>
          </form>
          <form class="form" id="pin-remove-form">
            <label>Code actuel pour retirer la protection<input name="currentPin" type="password" inputmode="numeric" required maxlength="6"></label>
            <button class="secondary" type="submit">Retirer le code PIN</button>
          </form>` : `
          <form class="form" id="pin-activate-form">
            <label>Nouveau code (4 à 6 chiffres)<input name="newPin" type="password" inputmode="numeric" required maxlength="6"></label>
            <label>Confirmer le code<input name="confirmNewPin" type="password" inputmode="numeric" required maxlength="6"></label>
            <button class="primary" type="submit">Activer le code PIN</button>
          </form>`}
        <button class="link-button" id="back-child" type="button">Retour à mon espace</button>
        <p class="status" data-status role="status">${escapeText(message)}</p>
      </section>`);
    app.querySelector("#back-child").addEventListener("click", () => enterChildSpace(profile, pinClient));
    const activate = app.querySelector("#pin-activate-form");
    if (activate) activate.addEventListener("submit", async event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      try {
        const baseRevision = await profileBaseRevision(profile.profileId);
        if (generation !== state.profileFlowGeneration) return;
        const result = await pinClient.setOwnPin({ newPin: String(data.get("newPin")), confirmNewPin: String(data.get("confirmNewPin")), baseRevision, isCurrent: () => generation === state.profileFlowGeneration });
        if (result?.cancelled || generation !== state.profileFlowGeneration) return;
        const refreshed = await refreshFamily({ isCurrent: () => generation === state.profileFlowGeneration });
        if (refreshed && generation === state.profileFlowGeneration) renderPinSettings(profile, pinClient, "Code PIN activé.", generation);
      } catch (error) { if (generation === state.profileFlowGeneration) status(errorMessage(error), "error"); }
    });
    const change = app.querySelector("#pin-change-form");
    if (change) change.addEventListener("submit", async event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      try {
        const baseRevision = await profileBaseRevision(profile.profileId);
        if (generation !== state.profileFlowGeneration) return;
        const result = await pinClient.setOwnPin({ currentPin: String(data.get("currentPin")), newPin: String(data.get("newPin")), confirmNewPin: String(data.get("confirmNewPin")), baseRevision, isCurrent: () => generation === state.profileFlowGeneration });
        if (result?.cancelled || generation !== state.profileFlowGeneration) return;
        const refreshed = await refreshFamily({ isCurrent: () => generation === state.profileFlowGeneration });
        if (refreshed && generation === state.profileFlowGeneration) renderPinSettings(profile, pinClient, "Code PIN modifié.", generation);
      } catch (error) { if (generation === state.profileFlowGeneration) status(errorMessage(error), "error"); }
    });
    const remove = app.querySelector("#pin-remove-form");
    if (remove) remove.addEventListener("submit", async event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      try {
        const baseRevision = await profileBaseRevision(profile.profileId);
        if (generation !== state.profileFlowGeneration) return;
        const result = await pinClient.removeOwnPin({ currentPin: String(data.get("currentPin")), baseRevision, isCurrent: () => generation === state.profileFlowGeneration });
        if (result?.cancelled || generation !== state.profileFlowGeneration) return;
        const refreshed = await refreshFamily({ isCurrent: () => generation === state.profileFlowGeneration });
        if (refreshed && generation === state.profileFlowGeneration) renderPinSettings(profile, pinClient, "Protection PIN retirée.", generation);
      } catch (error) { if (generation === state.profileFlowGeneration) status(errorMessage(error), "error"); }
    });
  });
}

function renderProfileDeletion(profile) {
  const baseRevision = state.familySnapshot?.revision;
  const deletionId = crypto.randomUUID();
  shell(`${brand()}
    <section class="panel" data-screen="profile-deletion" data-profile-id="${escapeText(profile.profileId)}" data-deletion-id="${escapeText(deletionId)}">
      <h2>Supprimer le profil de ${escapeText(profile.displayName)}</h2>
      <p class="muted">Profil concerné : <strong>${escapeText(profile.displayName)}</strong>, niveau ${escapeText(profile.level || "non renseigné")}. Cette action est irréversible.</p>
      <p>Les quiz, documents, résultats, progression, récompenses, préférences, PIN et données synchronisées de ce profil seront supprimés. Les autres profils de la famille seront conservés. Les appareils rechercheront cette suppression au démarrage et au retour en ligne.</p>
      <form class="form" id="profile-deletion-form">
        <label>Tape le nom du profil pour confirmer<input name="displayName" required maxlength="80" autocomplete="off"></label>
        <label>Tape ${PROFILE_DELETION_CONFIRMATION} pour confirmer<input name="confirmation" required maxlength="64" autocomplete="off"></label>
        <label>Mot de passe du compte parent<input name="reauthPassword" type="password" required maxlength="256" autocomplete="current-password"></label>
        <button class="primary" id="confirm-profile-deletion" type="submit">Supprimer définitivement ce profil</button>
      </form>
      <button class="link-button" id="cancel-profile-deletion" type="button">Annuler et conserver le profil</button>
      <p class="status" data-status role="status"></p>
    </section>`);
  const screen = app.querySelector('[data-screen="profile-deletion"]');
  const isCurrent = () => app.querySelector('[data-screen="profile-deletion"]') === screen;
  app.querySelector("#cancel-profile-deletion").addEventListener("click", () => renderFamily());
  app.querySelector("#profile-deletion-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (state.busy || !isCurrent()) return;
    state.busy = true;
    const button = app.querySelector("#confirm-profile-deletion");
    button.disabled = true;
    const data = new FormData(event.currentTarget);
    status("Suppression en cours…");
    try {
      const result = await state.runtime.deleteProfile(profile.profileId, {
        deletionId,
        displayName: String(data.get("displayName")),
        confirmation: String(data.get("confirmation")),
        reauthPassword: String(data.get("reauthPassword")),
        baseRevision
      }, { isCurrent });
      if (!isCurrent() || result?.cancelled) return;
      await refreshFamily({ isCurrent });
      if (!isCurrent()) return;
      renderFamily();
      const incomplete = state.lastReconciliation?.status === "local_incomplete";
      const message = result.duplicate
        ? `Le profil ${profile.displayName} était déjà supprimé. La liste est actualisée.`
        : `Profil ${profile.displayName} supprimé. Les autres profils sont conservés.`;
      status(incomplete ? `${message} Le nettoyage local devra être réessayé à la prochaine synchronisation.` : message, incomplete ? "error" : "success");
    } catch (error) {
      if (!isCurrent()) return;
      if (["PROFILE_ALREADY_DELETED", "FAMILY_REVISION_CONFLICT"].includes(error?.code)) {
        try { await refreshFamily({ isCurrent }); } catch {}
        if (isCurrent()) {
          renderFamily();
          status(errorMessage(error), "error");
        }
      } else {
        status(errorMessage(error), "error");
      }
    } finally {
      state.busy = false;
      const current = app.querySelector("#confirm-profile-deletion");
      if (current && isCurrent()) current.disabled = false;
    }
  });
}

function renderParentalRemove(profile) {
  shell(`${brand()}
    <section class="panel" data-screen="parental-remove">
      <h2>Supprimer le PIN de ${escapeText(profile.displayName)}</h2>
      <p class="muted">Action parentale : elle ne modifie aucune donnée pédagogique. Une réauthentification du compte parent est exigée.</p>
      <form class="form" id="parental-remove-form">
        <label>Tape CONFIRM-SUPPRESSION-PIN pour confirmer<input name="confirmation" required maxlength="64" autocomplete="off"></label>
        <label>Mot de passe du compte parent<input name="reauthPassword" type="password" required maxlength="256" autocomplete="current-password"></label>
        <button class="primary" type="submit">Supprimer le PIN</button>
      </form>
      <button class="link-button" id="back-family" type="button">Retour à l’espace familial</button>
      <p class="status" data-status role="status"></p>
    </section>`);
  const screen = app.querySelector('[data-screen="parental-remove"]');
  const isCurrent = () => app.querySelector('[data-screen="parental-remove"]') === screen;
  app.querySelector("#back-family").addEventListener("click", () => renderFamily());
  app.querySelector("#parental-remove-form").addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      if (!isCurrent()) return;
      const result = await pinClientFor(profile.profileId).removeParentalPin({
        confirmation: String(data.get("confirmation")),
        reauthPassword: String(data.get("reauthPassword")),
        isCurrent
      });
      if (!isCurrent() || result?.cancelled) return;
      const refreshed = await refreshFamily({ isCurrent });
      if (!isCurrent() || !refreshed) return;
      renderFamily();
      status("PIN supprimé. Aucune donnée pédagogique n’a été modifiée.", "success");
    } catch (error) { if (isCurrent()) status(errorMessage(error), "error"); }
  });
}

function renderGuestConversion(message = "") {
  shell(`${brand()}
    <section class="panel" data-screen="guest-conversion">
      <h2>Rattacher un compte adulte</h2>
      <p class="muted">Saisis l’adresse e-mail du parent. Les droits parentaux resteront fermés jusqu’à la confirmation réelle de cette adresse sur l’appareil invité.</p>
      <form class="form" id="guest-conversion-form">
        <label>Adresse e-mail du parent<input name="email" type="email" autocomplete="email" required maxlength="254"></label>
        <button class="primary" type="submit">Envoyer le lien de confirmation</button>
      </form>
      <button class="link-button" id="back-guest" type="button">Retour à l’espace invité</button>
      <p class="status" data-status role="status">${escapeText(message)}</p>
    </section>`);
  const screen = app.querySelector('[data-screen="guest-conversion"]');
  const isCurrent = () => app.querySelector('[data-screen="guest-conversion"]') === screen;
  app.querySelector("#back-guest").addEventListener("click", () => renderGuest());
  app.querySelector("#guest-conversion-form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector("button");
    button.disabled = true;
    const email = String(new FormData(event.currentTarget).get("email")).trim();
    const intentId = crypto.randomUUID();
    storeConversionIntent(intentId);
    status("Envoi de la demande de confirmation…");
    try {
      const result = await state.runtime.startGuestConversion(email, intentId, { isCurrent });
      if (!isCurrent() || result?.cancelled) return;
      renderGuestConversionPending(email, intentId);
    } catch (error) {
      if (!isCurrent()) return;
      if (error?.code === "EMAIL_EXISTS") storeConversionIntent(null);
      status(errorMessage(error), "error");
      button.disabled = false;
    }
  });
}

function renderGuestConversionPending(email, intentId, message = "") {
  storeConversionIntent(intentId);
  shell(`${brand()}
    <section class="panel" data-screen="guest-conversion-pending" data-intent-id="${escapeText(intentId)}">
      <h2>Confirmation e-mail en attente</h2>
      <p class="muted">Consulte <strong>${escapeText(email)}</strong> et ouvre le lien de confirmation. Ton espace invité reste utilisable et aucun droit parental n’est ouvert pendant l’attente.</p>
      <div class="actions">
        <button class="secondary" id="conversion-refresh" type="button">J’ai ouvert le lien</button>
        <button class="link-button" id="conversion-resend" type="button">Renvoyer l’e-mail</button>
        <button class="link-button" id="back-guest" type="button">Retour à l’espace invité</button>
      </div>
      <p class="status" data-status role="status">${escapeText(message)}</p>
    </section>`);
  const screen = app.querySelector('[data-screen="guest-conversion-pending"][data-intent-id="' + intentId + '"]');
  const isCurrent = () => app.querySelector('[data-screen="guest-conversion-pending"][data-intent-id="' + intentId + '"]') === screen;
  app.querySelector("#back-guest").addEventListener("click", () => renderGuest());
  app.querySelector("#conversion-refresh").addEventListener("click", () => handleConversionIntent(intentId, email));
  app.querySelector("#conversion-resend").addEventListener("click", async () => {
    const button = app.querySelector("#conversion-resend");
    button.disabled = true;
    try {
      const result = await state.runtime.startGuestConversion(email, intentId, { resend: true, isCurrent });
      if (!isCurrent() || result?.cancelled) return;
      status("E-mail de confirmation renvoyé.", "success");
    } catch (error) {
      if (isCurrent()) status(errorMessage(error), "error");
    } finally {
      const current = app.querySelector("#conversion-resend");
      if (current && isCurrent()) current.disabled = false;
    }
  });
}

function renderConversionPassword(intentId, email, message = "") {
  shell(`${brand()}
    <section class="panel" data-screen="conversion-password" data-intent-id="${escapeText(intentId)}">
      <h2>Choisir le mot de passe parent</h2>
      <p class="muted">L’adresse ${escapeText(email)} est confirmée. Définis maintenant le mot de passe du compte adulte. Il ne sera jamais enregistré dans le stockage de l’application.</p>
      <form class="form" id="conversion-password-form">
        <label>Nouveau mot de passe<input name="password" type="password" autocomplete="new-password" required minlength="10" maxlength="256"></label>
        <label>Confirmer le mot de passe<input name="confirmation" type="password" autocomplete="new-password" required minlength="10" maxlength="256"></label>
        <button class="primary" type="submit">Finaliser le compte adulte</button>
      </form>
      <p class="status" data-status role="status">${escapeText(message)}</p>
    </section>`);
  const screen = app.querySelector('[data-screen="conversion-password"][data-intent-id="' + intentId + '"]');
  const isCurrent = () => app.querySelector('[data-screen="conversion-password"][data-intent-id="' + intentId + '"]') === screen;
  app.querySelector("#conversion-password-form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector("button");
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password"));
    if (password !== String(data.get("confirmation"))) return status("Les deux mots de passe ne correspondent pas.", "error");
    button.disabled = true;
    status("Finalisation du compte adulte…");
    try {
      if (!isCurrent()) return;
      await state.runtime.auth.updatePassword(password);
      if (!isCurrent()) return;
      await state.runtime.auth.refreshSession();
      if (!isCurrent()) return;
      const result = await state.runtime.completeRegistration(intentId, { isCurrent });
      if (!isCurrent() || result?.cancelled) return;
      state.access = result.access;
      await setFamilySnapshot(result.snapshot);
      storeConversionIntent(null);
      history.replaceState(null, "", "/");
      renderFamily();
      const credit = result.aiCredit?.kind === "guest_total"
        ? ` Solde découverte conservé : ${result.aiCredit.availableUnits} / ${result.aiCredit.grantedUnits} générations.`
        : "";
      status(`Compte adulte finalisé. Les fonctions parentales sont disponibles.${credit}`, "success");
    } catch (error) {
      if (isCurrent()) {
        status(errorMessage(error), "error");
        button.disabled = false;
      }
    }
  });
}

async function handleConversionIntent(intentId, knownEmail = "") {
  shell(`${brand()}<section class="panel" data-screen="conversion-check" data-intent-id="${escapeText(intentId)}"><p>Vérification de la confirmation e-mail…</p></section>`);
  const screen = app.querySelector('[data-screen="conversion-check"][data-intent-id="' + intentId + '"]');
  const isCurrent = () => app.querySelector('[data-screen="conversion-check"][data-intent-id="' + intentId + '"]') === screen;
  try {
    storeConversionIntent(intentId);
    const result = await state.runtime.getConversionStatus(intentId, { isCurrent });
    if (!isCurrent() || result?.cancelled) return;
    const session = await state.runtime.getSession();
    if (!isCurrent()) return;
    const email = knownEmail || session?.user?.new_email || session?.user?.email || "";
    if (result.state === "adult_finalized") {
      state.access = result.access;
      storeConversionIntent(null);
      history.replaceState(null, "", "/");
      const refreshed = await refreshFamily({ isCurrent });
      if (!isCurrent() || !refreshed) return;
      renderFamily();
      return;
    }
    if (result.readyForFinalization) {
      renderConversionPassword(intentId, email);
      return;
    }
    renderGuestConversionPending(email, intentId, "La preuve de confirmation n’est pas encore disponible. Les fonctions parentales restent fermées.");
  } catch (error) {
    if (isCurrent()) renderGuestConversion(errorMessage(error));
  }
}

function renderParentGate() {
  shell(`${brand()}
    <section class="panel" data-screen="parent-gate">
      <h2>Espace parental</h2>
      <p class="muted">Cet espace est réservé au parent. Confirme le mot de passe du compte parent.</p>
      <form class="form" id="parent-gate-form">
        <label>Mot de passe du compte parent<input name="password" type="password" required maxlength="256" autocomplete="current-password"></label>
        <button class="primary" type="submit">Confirmer</button>
      </form>
      <button class="link-button" id="back-picker" type="button">Retour au sélecteur</button>
      <p class="status" data-status role="status"></p>
    </section>`);
  app.querySelector("#back-picker").addEventListener("click", () => renderProfilePicker());
  app.querySelector("#parent-gate-form").addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      const session = await state.runtime.getSession();
      const email = state.parentEmail || session?.user?.email;
      await state.runtime.auth.signIn(email, String(data.get("password")));
      await loadFamily();
    } catch { status("Mot de passe parental incorrect.", "error"); }
  });
}

async function signOut() {
  state.profileFlowGeneration += 1;
  const generation = state.profileFlowGeneration;
  const native = state.native;
  if (native) native.destroyed = true;
  if (native) await native.saveChain;
  if (generation !== state.profileFlowGeneration || state.native !== native) return;
  detachSessionListener();
  state.activeBridge?.dispose?.();
  state.activeBridge = null;
  delete window.__FLAMQUIZ_COMPAT__;
  state.activeProfileId = null;
  state.quizSession = null;
  state.currentQuizState = null;
  state.lastSessionSaveJson = "";
  try {
    const session = await state.runtime.getSession();
    const result = await state.runtime.signOut({
      isCurrent: () => generation === state.profileFlowGeneration && state.native === native
    });
    if (result?.cancelled || generation !== state.profileFlowGeneration || state.native !== native) return;
    if (session?.user?.id) removeFamilyCache(localStorage, session.user.id);
    state.familySnapshot = null;
    state.familyFromCache = false;
    state.access = null;
    state.lastReconciliation = null;
    state.pinClients.clear();
    renderAuth("Déconnexion effectuée.");
  } catch (error) {
    if (generation === state.profileFlowGeneration && state.native === native) {
      status(errorMessage(error), "error");
    }
  }
}

async function boot() {
  try {
    const config = await loadRuntimeConfig();
    void registerOfflineShell({ config });
    state.runtime = createFlamQuizRuntime({
      config,
      createSupabaseClient: createClient,
      deviceStorage: createBrowserDeviceStorage(),
      authStorage: createBrowserAuthStorage()
    });
    state.revisionKeyrings = createRevisionKeyringController({
      storage: localStorage,
      fetchKeyring: () => state.runtime.getRevisionKeyring(),
      legacyPublicKey: config.revisionResources?.publicKey || null,
      staticKeyring: config.revisionResources?.keyring || null
    });
    await state.revisionKeyrings.initialize();
    window.addEventListener("online", () => {
      void state.revisionKeyrings?.synchronize();
      void scheduleFamilyRefresh();
    });
    state.runtime.auth.onChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) {
        renderPasswordReset();
        return;
      }
      if (!session) {
        state.familySnapshot = null;
        renderAuth();
      }
    });
    state.conversionIntentId = storedConversionIntent();
    const { session, offline } = await getSessionAllowOffline();
    state.offlineSession = offline;
    const conversionIntent = new URLSearchParams(window.location.search).get("intent");
    if (session && conversionIntent && !offline) {
      state.parentEmail = state.parentEmail || session.user?.email || null;
      await handleConversionIntent(conversionIntent);
    } else if (session) {
      state.parentEmail = state.parentEmail || session.user?.email || null;
      await loadFamily();
    } else renderAuth();
  } catch {
    shell(`${brand()}
      <section class="panel">
        <h2>Flam’Quiz se prépare</h2>
        <p class="muted">L’environnement familial n’est pas encore configuré. Aucun compte ni aucune donnée n’a été modifié.</p>
        <p class="status error">Configuration de connexion indisponible.</p>
      </section>`);
  }
}

boot();
