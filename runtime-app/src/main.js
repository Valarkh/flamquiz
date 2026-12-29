import { createClient } from "@supabase/supabase-js";
import { scrypt } from "@noble/hashes/scrypt";
import { createBrowserDeviceStorage, createFlamQuizRuntime, createClaudeCompatibility, loadRuntimeConfig, createPinClient, createBrowserPinStorage } from "../../runtime/src/index.js";
import { createQuizSessionStore } from "../../runtime/src/quiz-session.js";
import { createSessionMessage, acceptParentSessionMessage, SESSION_MESSAGE_TYPES } from "../../runtime/src/session-protocol.js";
import { resolveSnapshotApplication, snapshotGuardError } from "../../runtime/src/snapshot-guard.js";
import "./styles.css";

const app = document.querySelector("#app");
const state = {
  runtime: null, familySnapshot: null, selectedProfileId: null, busy: false,
  parentEmail: null, activeProfileId: null, pinClients: new Map(),
  quizSession: null, currentQuizState: null, activeBridge: null,
  sessionListener: null, lastSessionSaveJson: ""
};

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

function shell(content) { app.innerHTML = content; }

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
    PIN_INCORRECT: "Code incorrect. Réessaie.",
    PIN_LOCKED: "Trop d’essais. Patiente avant de réessayer.",
    PIN_ONLINE_REQUIRED: "Une connexion est nécessaire pour ouvrir ce profil.",
    PIN_POLICY_INVALID: "Le code doit contenir 4 à 6 chiffres.",
    PIN_CONFIRMATION_MISMATCH: "Les deux codes ne correspondent pas.",
    PIN_CURRENT_REQUIRED: "Le code actuel est nécessaire.",
    PIN_REVISION_CONFLICT: "Le profil a changé sur un autre appareil. Recharge puis réessaie.",
    REAUTH_FAILED: "Mot de passe parental incorrect.",
    PIN_CONFIRMATION_REQUIRED: "Confirmation parentale requise."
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

async function refreshFamily() {
  const response = await state.runtime.getFamilySnapshot();
  // M165.1.1 — un snapshot de famille plus ancien ne remplace jamais un plus récent ;
  // à révision identique, seul un contenu identique est acceptable (DEC-035).
  const decision = resolveSnapshotApplication(state.familySnapshot, response.snapshot);
  if (decision.reason === "conflict") throw snapshotGuardError(decision);
  if (decision.apply) state.familySnapshot = response.snapshot;
  return state.familySnapshot;
}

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
  shell(`${brand()}<section class="panel"><p>Chargement de l’espace familial…</p></section>`);
  try {
    await refreshFamily();
    renderFamily();
  } catch (error) {
    if (error?.code === "FAMILY_NOT_FOUND") renderCreateFamily();
    else renderAuth(errorMessage(error));
  }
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
      <button class="link-button" id="signout" type="button">Se déconnecter</button>
      <p class="status" data-status role="status"></p>
    </section>`);
  app.querySelector("#family-form").addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      const result = await state.runtime.createFamily(String(data.get("name")));
      state.familySnapshot = result.snapshot;
      renderFamily();
    } catch (error) { status(errorMessage(error), "error"); }
  });
  app.querySelector("#signout").addEventListener("click", signOut);
}

function renderFamily() {
  const snapshot = state.familySnapshot;
  const familyName = snapshot?.data?.name || "Espace familial";
  const profiles = snapshot?.data?.profiles || [];
  shell(`${brand()}
    <section class="panel">
      <div class="topline"><span class="pill">Compte parent connecté</span><button class="link-button small" id="signout" type="button">Déconnexion</button></div>
      <h2>${escapeText(familyName)}</h2>
      <p class="muted">Les profils enfants sont gérés ici par le parent.</p>
      <div class="actions"><button class="secondary" id="child-picker" type="button">Espace enfants (sélecteur de profils)</button></div>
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
        state.familySnapshot = result.familySnapshot;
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
    list.append(row);
  }
  app.querySelector("#child-picker").addEventListener("click", () => renderProfilePicker());
  app.querySelector("#profile-form").addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const button = event.currentTarget.querySelector("button");
    button.disabled = true;
    try {
      const result = await state.runtime.createProfile(String(data.get("displayName")), snapshot.revision, String(data.get("level") || "6e"));
      state.familySnapshot = result.familySnapshot;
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
  const profiles = (state.familySnapshot?.data?.profiles || []).filter(profile => profile.status === "active");
  shell(`${brand()}
    <section class="panel" data-screen="profile-picker">
      <h2>Qui utilise Flam’Quiz ?</h2>
      <p class="muted">Choisis ton profil. Un code peut être demandé pour certains profils.</p>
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
  const pinClient = pinClientFor(profile.profileId);
  try {
    await pinClient.syncFromFamilySnapshot(state.familySnapshot);
    const pinState = await pinClient.getState();
    if (pinState.pinEnabled) {
      renderPinEntry(profile, pinClient);
      return;
    }
    await enterChildSpace(profile, pinClient);
  } catch (error) {
    status(errorMessage(error), "error");
  }
}

function renderPinEntry(profile, pinClient, message = "") {
  pinClient.getState().then(pinState => {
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
        await pinClient.unlock(String(data.get("pin")));
        await enterChildSpace(profile, pinClient);
      } catch (error) {
        if (error?.code === "PIN_LOCKED") {
          const pinState = await pinClient.getState();
          status(`Trop d’essais. Réessaie dans ${pinState.retryAfter} s.`, "error");
          renderPinEntry(profile, pinClient, `Trop d’essais. Réessaie dans ${pinState.retryAfter} s.`);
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
  let pending = null;
  try {
    const raw = localStorage.getItem(key);
    if (raw) pending = JSON.parse(raw);
  } catch { pending = null; }
  if (!pending || typeof pending.generationId !== "string") return;
  let result;
  try {
    result = await state.runtime.getAiGeneration(profileId, pending.generationId);
  } catch {
    return;
  }
  if (state.activeProfileId !== profileId) return;
  const generationStatus = result?.generation?.status;
  const banner = app.querySelector("[data-ai-recovery]");
  if (generationStatus === "completed" && result.quiz) {
    try { localStorage.removeItem(key); } catch { /* stockage indisponible */ }
    if (banner) {
      banner.hidden = false;
      banner.textContent = `Ton quiz « ${result.quiz.title || "sans titre"} » est prêt : retrouve-le dans « Mes derniers quiz ».`;
    }
  } else if (generationStatus === "unusable_source" || generationStatus === "failed_final" || generationStatus === "outcome_unknown") {
    try { localStorage.removeItem(key); } catch { /* stockage indisponible */ }
    if (banner) {
      banner.hidden = false;
      banner.textContent = "La dernière création de quiz n’a pas abouti. Tu peux réessayer avec une nouvelle photo, ou demander à un adulte.";
    }
  }
  // failed_retryable, accepted, running : le pending est conservé (réessai de la même
  // intention ou génération encore en cours sur un autre appareil).
}

async function enterChildSpace(profile, pinClient) {
  const familyId = state.familySnapshot?.data?.familyId;
  if (!familyId || !profile?.profileId || profile.status !== "active") {
    status("Ce profil n’est pas disponible.", "error");
    return;
  }
  detachSessionListener();
  state.activeProfileId = profile.profileId;
  state.activeBridge = createClaudeCompatibility({ runtime: state.runtime, familyId, profileId: profile.profileId });
  window.__FLAMQUIZ_COMPAT__ = state.activeBridge;
  void window.__FLAMQUIZ_COMPAT__.syncPendingCompletions().catch(() => {});
  void reconcilePendingAiGeneration(profile.profileId);
  const session = createQuizSessionStore({ runtime: state.runtime, profileId: profile.profileId, storage: createBrowserPinStorage() });
  state.quizSession = session;
  // M169 — au retour réseau, on resynchronise la session SANS action de l'enfant : les réponses
  // données hors ligne sont poussées et surtout le marqueur « cleared » d'une session terminée
  // hors ligne est propagé au serveur (sans cela elle ressusciterait sur un autre appareil).
  // resume() est sérialisé dans la file du store : aucune course avec les sauvegardes en cours.
  state.sessionOnlineListener = () => { void session.resume().catch(() => {}); };
  window.addEventListener("online", state.sessionOnlineListener);
  state.currentQuizState = null;
  state.lastSessionSaveJson = "";
  let paused = null;
  try { paused = await session.resume(); } catch { paused = null; }
  shell(`<section class="game-shell" data-screen="child-space" data-active-profile="${escapeText(profile.profileId)}">
    <header class="game-toolbar">
      <button class="secondary" id="switch-profile" type="button">← Changer de profil</button>
      <span class="game-profile">${escapeText(profile.displayName)}</span>
      <button class="link-button small" id="pin-settings" type="button">Code PIN</button>
    </header>
    ${paused ? `<div class="panel" data-paused-quiz="${escapeText(paused.quizId || "quiz")}">
      <p>Quiz en pause restauré : <strong>${escapeText(paused.title || paused.quizId || "quiz")}</strong></p>
      <div class="actions">
        <button class="primary" id="resume-quiz" type="button">Reprendre</button>
        <button class="link-button" id="abandon-quiz" type="button">Abandonner</button>
      </div>
    </div>` : ""}
    <div class="panel" data-ai-recovery hidden></div>
    <div class="panel" data-progression-certified hidden>
      <p>Progression certifiée par le serveur : <strong data-progression-badges></strong> · <span data-progression-stars></span> · <span data-progression-flame></span></p>
      <p class="small" data-progression-lessons></p>
    </div>
    <iframe class="game-frame" title="Flam’Quiz pour ${escapeText(profile.displayName)}" src="/legacy/index.html?profileId=${encodeURIComponent(profile.profileId)}" referrerpolicy="no-referrer"></iframe>
  </section>`);
  // M165 — la progression affichée ici provient exclusivement de la projection serveur
  // (tentatives vérifiées + récompenses calculées serveur) ; aucune valeur locale client.
  void state.runtime.getProfileSnapshot(profile.profileId, "m153").then(response => {
    const progression = response?.snapshot?.data?.progression;
    const panel = app.querySelector("[data-progression-certified]");
    if (!progression || !panel || state.activeProfileId !== profile.profileId) return;
    panel.hidden = false;
    panel.querySelector("[data-progression-badges]").textContent = `${progression.badges.length} / 19 badges`;
    panel.querySelector("[data-progression-stars]").textContent = `${progression.metrics.stars} étoiles`;
    panel.querySelector("[data-progression-flame]").textContent = `flamme ${progression.flame.currentStreak}`;
    panel.querySelector("[data-progression-lessons]").textContent =
      `${progression.currentProgress.explored} leçons explorées, ${progression.currentProgress.mastered} maîtrisées (meilleurs scores courants)`;
  }).catch(() => { /* panneau masqué si la projection est indisponible */ });
  const iframe = app.querySelector("iframe.game-frame");
  let helloReceived = false;
  let pendingResume = null;
  let saveChain = Promise.resolve();

  // Sauvegarde continue au fil du quiz : dédoublonnée et sérialisée, attribuée au profil d'origine.
  function scheduleSave() {
    const current = state.currentQuizState;
    if (!current || state.activeProfileId !== profile.profileId) return;
    const json = JSON.stringify(current);
    if (json === state.lastSessionSaveJson) return;
    state.lastSessionSaveJson = json;
    saveChain = saveChain.then(() => session.pause(current)).catch(() => { /* la copie locale reste */ });
  }

  function sendResume(sessionState) {
    try {
      iframe.contentWindow?.postMessage(
        createSessionMessage(SESSION_MESSAGE_TYPES.RESUME, profile.profileId, { state: sessionState }),
        window.location.origin
      );
    } catch { /* iframe indisponible : le bandeau reste proposé */ }
  }

  function onSessionMessage(event) {
    const message = acceptParentSessionMessage(event, {
      iframeWindow: iframe.contentWindow,
      origin: window.location.origin,
      activeProfileId: state.activeProfileId
    });
    if (!message) return;
    if (message.type === SESSION_MESSAGE_TYPES.HELLO) {
      helloReceived = true;
      if (pendingResume) { sendResume(pendingResume); pendingResume = null; }
      return;
    }
    if (message.type === SESSION_MESSAGE_TYPES.STATE) {
      state.currentQuizState = message.state;
      scheduleSave();
      return;
    }
    if (message.type === SESSION_MESSAGE_TYPES.END) {
      state.currentQuizState = null;
      state.lastSessionSaveJson = "";
      void session.clear().catch(() => {});
    }
  }
  window.addEventListener("message", onSessionMessage);
  state.sessionListener = onSessionMessage;

  app.querySelector("#switch-profile").addEventListener("click", () => switchProfile(profile, pinClient));
  app.querySelector("#pin-settings").addEventListener("click", () => renderPinSettings(profile, pinClient));
  const resume = app.querySelector("#resume-quiz");
  if (resume) resume.addEventListener("click", () => {
    state.currentQuizState = paused;
    status("Quiz repris.", "success");
    if (!helloReceived) { pendingResume = paused; return; }
    sendResume(paused);
  });
  const abandon = app.querySelector("#abandon-quiz");
  if (abandon) abandon.addEventListener("click", async () => {
    state.currentQuizState = null;
    state.lastSessionSaveJson = "";
    await session.clear();
    await enterChildSpace(profile, pinClient);
  });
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
  // Pause durable du quiz en cours, attribuée au profil d'origine (DEC-032, arbitrage 5).
  const session = state.quizSession;
  const iframe = app.querySelector("iframe.game-frame");
  if (session && iframe) {
    try {
      const finalState = await requestSessionSnapshot(iframe, profile.profileId);
      if (finalState && state.activeProfileId === profile.profileId) state.currentQuizState = finalState;
    } catch { /* on conserve le dernier état reçu */ }
  }
  if (session && state.currentQuizState
      && JSON.stringify(state.currentQuizState) !== state.lastSessionSaveJson) {
    try { await session.pause(state.currentQuizState); } catch { /* la copie locale reste */ }
  }
  state.currentQuizState = null;
  state.lastSessionSaveJson = "";
  detachSessionListener();
  pinClient.switchContext();
  state.activeBridge?.dispose?.();
  state.activeBridge = null;
  delete window.__FLAMQUIZ_COMPAT__;
  state.activeProfileId = null;
  state.quizSession = null;
  try { await refreshFamily(); } catch { /* sélecteur avec le dernier état connu */ }
  renderProfilePicker();
}

function renderPinSettings(profile, pinClient, message = "") {
  pinClient.getState().then(pinState => {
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
        await pinClient.setOwnPin({ newPin: String(data.get("newPin")), confirmNewPin: String(data.get("confirmNewPin")), baseRevision });
        await refreshFamily();
        renderPinSettings(profile, pinClient, "Code PIN activé.");
      } catch (error) { status(errorMessage(error), "error"); }
    });
    const change = app.querySelector("#pin-change-form");
    if (change) change.addEventListener("submit", async event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      try {
        const baseRevision = await profileBaseRevision(profile.profileId);
        await pinClient.setOwnPin({ currentPin: String(data.get("currentPin")), newPin: String(data.get("newPin")), confirmNewPin: String(data.get("confirmNewPin")), baseRevision });
        await refreshFamily();
        renderPinSettings(profile, pinClient, "Code PIN modifié.");
      } catch (error) { status(errorMessage(error), "error"); }
    });
    const remove = app.querySelector("#pin-remove-form");
    if (remove) remove.addEventListener("submit", async event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      try {
        const baseRevision = await profileBaseRevision(profile.profileId);
        await pinClient.removeOwnPin({ currentPin: String(data.get("currentPin")), baseRevision });
        await refreshFamily();
        renderPinSettings(profile, pinClient, "Protection PIN retirée.");
      } catch (error) { status(errorMessage(error), "error"); }
    });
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
  app.querySelector("#back-family").addEventListener("click", () => renderFamily());
  app.querySelector("#parental-remove-form").addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      await pinClientFor(profile.profileId).removeParentalPin({
        confirmation: String(data.get("confirmation")),
        reauthPassword: String(data.get("reauthPassword"))
      });
      await refreshFamily();
      renderFamily();
      status("PIN supprimé. Aucune donnée pédagogique n’a été modifiée.", "success");
    } catch (error) { status(errorMessage(error), "error"); }
  });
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
  detachSessionListener();
  state.activeProfileId = null;
  state.currentQuizState = null;
  state.lastSessionSaveJson = "";
  try {
    await state.runtime.signOut();
    state.familySnapshot = null;
    state.pinClients.clear();
    renderAuth("Déconnexion effectuée.");
  } catch (error) {
    status(errorMessage(error), "error");
  }
}

async function boot() {
  try {
    const config = await loadRuntimeConfig();
    state.runtime = createFlamQuizRuntime({
      config,
      createSupabaseClient: createClient,
      deviceStorage: createBrowserDeviceStorage()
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
    const session = await state.runtime.getSession();
    if (session) {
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
