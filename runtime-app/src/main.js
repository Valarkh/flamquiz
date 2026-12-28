import { createClient } from "@supabase/supabase-js";
import { createBrowserDeviceStorage, createFlamQuizRuntime, createClaudeCompatibility, loadRuntimeConfig } from "../../runtime/src/index.js";
import "./styles.css";

const app = document.querySelector("#app");
const state = { runtime: null, familySnapshot: null, selectedProfileId: null, busy: false };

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
  app.innerHTML = content;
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
    AI_PROVIDER_NOT_CONFIGURED: "La création de quiz sera disponible après configuration du service IA."
  };
  return known[error?.code] || "Une difficulté est survenue. Réessaie ou demande à un adulte.";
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
      await state.runtime.signIn(String(data.get("email")), String(data.get("password")));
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
    const response = await state.runtime.getFamilySnapshot();
    state.familySnapshot = response.snapshot;
    renderFamily();
  } catch (error) {
    if (error?.code === "FAMILY_NOT_FOUND") renderCreateFamily();
    else if (error?.code === "SESSION_REQUIRED" || error?.code === "DEVICE_REVOKED") renderAuth(errorMessage(error));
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
      <div class="profile-list" id="profiles"></div>
      <div class="divider"></div>
      <h2>Ajouter un profil enfant</h2>
      <form class="form" id="profile-form">
        <label>Prénom ou pseudonyme<input name="displayName" required maxlength="80" placeholder="Prénom de l’enfant"></label>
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
    row.append(name, badge);
    if (profile.status === "active") {
      const launch = document.createElement("button");
      launch.type = "button";
      launch.className = "secondary small";
      launch.textContent = "Ouvrir Flam’Quiz";
      launch.addEventListener("click", () => openProfile(profile));
      row.append(launch);
    }
    list.append(row);
  }
  app.querySelector("#profile-form").addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const button = event.currentTarget.querySelector("button");
    button.disabled = true;
    try {
      const result = await state.runtime.createProfile(String(data.get("displayName")), snapshot.revision);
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

function openProfile(profile) {
  const familyId = state.familySnapshot?.data?.familyId;
  if (!familyId || !profile?.profileId || profile.status !== "active") {
    status("Ce profil n’est pas disponible.", "error");
    return;
  }
  window.__FLAMQUIZ_COMPAT__ = createClaudeCompatibility({
    runtime: state.runtime,
    familyId,
    profileId: profile.profileId
  });
  void window.__FLAMQUIZ_COMPAT__.syncPendingCompletions().catch(() => {});
  shell(`<section class="game-shell">
    <header class="game-toolbar">
      <button class="secondary" id="back-family" type="button">← Espace familial</button>
      <span class="game-profile">${escapeText(profile.displayName)}</span>
    </header>
    <iframe class="game-frame" title="Flam’Quiz pour ${escapeText(profile.displayName)}" src="/legacy/index.html?profileId=${encodeURIComponent(profile.profileId)}" referrerpolicy="no-referrer"></iframe>
  </section>`);
  app.querySelector("#back-family").addEventListener("click", () => {
    window.__FLAMQUIZ_COMPAT__?.dispose();
    delete window.__FLAMQUIZ_COMPAT__;
    renderFamily();
  });
}

async function signOut() {
  try {
    await state.runtime.signOut();
    state.familySnapshot = null;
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
    if (session) await loadFamily();
    else renderAuth();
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
