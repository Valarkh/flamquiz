const STATUS_LABELS = {
  pending: 'En attente', in_review: 'En revue', ready: 'Prête', published: 'Publiée',
  rejected: 'Refusée', revoked: 'Révoquée', approved: 'Validée'
};
const PERMISSION_LABELS = {
  contribute: 'Contribuer', validate_human: 'Validation humaine',
  validate_automated: 'Validation automatisée', revoke: 'Révoquer', administer: 'Administrer et publier'
};
const ELEVATED = new Set(['validate_human', 'validate_automated', 'revoke', 'administer']);

export function escapeCuratorHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

export function curatorErrorMessage(error) {
  const messages = {
    NETWORK_UNAVAILABLE: 'Connexion impossible. Réessaie lorsque le réseau est rétabli.',
    SESSION_REQUIRED: 'Reconnecte le compte curateur.',
    DEVICE_REVOKED: 'Cet appareil n’est plus autorisé.',
    CATALOGUE_REGISTRAR_FORBIDDEN: 'Ce compte ne possède pas la permission active requise.',
    CATALOGUE_SELF_ADMINISTRATION_FORBIDDEN: 'Un administrateur ne peut pas modifier sa propre habilitation.',
    CATALOGUE_CONFLICT_OF_INTEREST: 'Le contributeur ne peut pas relire ou publier sa propre contribution.',
    CATALOGUE_CONTRIBUTION_RIGHTS_INVALID: 'L’attestation de droits est incomplète.',
    CATALOGUE_EVIDENCE_INVALID: 'Les preuves, dates ou la note de revue sont incomplètes.',
    CATALOGUE_CLASSIFICATION_CHECK_REQUIRED: 'Confirme dans les preuves avoir contrôlé la classification et sa justification pédagogique.',
    CATALOGUE_HUMAN_VALIDATION_REQUIRED: 'Ce contenu nécessite une validation humaine.',
    CATALOGUE_INSUFFICIENT_INDEPENDENT_SOURCES: 'Deux sources de domaine concordantes et réellement indépendantes sont requises.',
    CATALOGUE_PUBLICATION_CONFIRMATION_REQUIRED: 'Saisis exactement PUBLIER pour confirmer.',
    CATALOGUE_REVOCATION_INVALID: 'Saisis REVOQUER et un motif explicite.',
    CATALOGUE_NO_APPROVED_QUESTION: 'Au moins une question doit être validée avant publication.',
    CATALOGUE_SUBMISSION_ALREADY_PUBLISHED: 'Une modification éditoriale nécessite une nouvelle contribution et une nouvelle version.'
  };
  return messages[error?.code] || error?.message || 'L’opération curateur a échoué. Réessaie.';
}

export function parseCuratorJson(value, label = 'JSON') {
  try {
    return JSON.parse(value);
  } catch {
    const error = new Error(`${label} invalide : vérifie la syntaxe JSON.`);
    error.code = 'CATALOGUE_JSON_INVALID';
    throw error;
  }
}

export function buildCuratorContributionPayload(lesson, title, questions, { pedagogicalContractVersion, contentProductionVersion } = {}) {
  if (!lesson?.lessonId || typeof title !== 'string' || !title.trim() || !Array.isArray(questions)
    || questions.length < 1 || questions.length > 50) {
    const error = new Error('Renseigne une leçon, un titre et entre 1 et 50 questions.');
    error.code = 'CATALOGUE_SUBMISSION_INVALID';
    throw error;
  }
  return {
    title: title.trim(),
    subject: lesson.subjectId,
    subjectId: lesson.subjectId,
    level: lesson.level,
    levelId: lesson.level,
    chapterId: lesson.chapterId,
    chapitre: lesson.chapterId,
    lessonId: lesson.lessonId,
    quizType: 'training',
    train: true,
    ...(pedagogicalContractVersion !== undefined && pedagogicalContractVersion !== null && pedagogicalContractVersion !== ''
      ? { pedagogicalContractVersion: Number(pedagogicalContractVersion) }
      : {}),
    ...(contentProductionVersion !== undefined && contentProductionVersion !== null && contentProductionVersion !== ''
      ? { contentProductionVersion: Number(contentProductionVersion) }
      : {}),
    questions,
    best: null
  };
}

export function latestCuratorReviews(reviews) {
  const latest = new Map();
  for (const review of reviews || []) latest.set(review.sourceQuestionId, review);
  return latest;
}

function evidenceTemplate() {
  return JSON.stringify({
    answerCorroborated: false,
    explanationCorroborated: false,
    contextChecked: false,
    contradictionsChecked: false,
    classificationChecked: false,
    factClass: 'simple',
    sensitivity: 'none',
    complexity: 'simple',
    ambiguity: 'none',
    contradictions: 'none',
    reviewNote: '',
    sources: []
  }, null, 2);
}

function questionTemplate() {
  return JSON.stringify([
    { q: '', choices: ['', ''], answer: 0, why: '', tip: '', choiceIds: ['q1-c1', 'q1-c2'] }
  ], null, 2);
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString('fr-FR') : String(value);
}

function statusLabel(value) {
  return STATUS_LABELS[value] || value || '—';
}

function has(session, permission) {
  return Boolean(session?.access && session.registrar?.permissions?.includes(permission));
}

function elevated(session) {
  return Boolean(session?.access && session.registrar?.permissions?.some(permission => ELEVATED.has(permission)));
}

export function mountCurator({ root, runtime, onExit, isCurrent = () => true }) {
  const state = {
    session: null,
    view: { name: 'loading' },
    contributions: [],
    filters: { status: '', lessonId: '', from: '', to: '' },
    auditFilters: { submissionId: '', quizId: '', limit: 50 },
    registrars: [],
    audit: [],
    error: '',
    notice: '',
    disposed: false
  };

  function current() {
    return !state.disposed && isCurrent();
  }

  function permissions() {
    return state.session?.registrar?.permissions || [];
  }

  function setError(error) {
    state.error = curatorErrorMessage(error);
    state.notice = '';
  }

  function navigation() {
    if (!state.session?.access) return '';
    const tabs = [
      ['contributions', 'Contributions', true],
      ['new', 'Nouvelle contribution', has(state.session, 'contribute')],
      ['registrars', 'Registrateurs', has(state.session, 'administer')],
      ['audit', 'Audit', elevated(state.session)]
    ];
    return `<nav class="curator-tabs" aria-label="Sections du curateur">${tabs.filter(([_id, _label, visible]) => visible).map(([id, label]) =>
      `<button type="button" class="secondary small" data-curator-action="tab" data-tab="${id}">${label}</button>`
    ).join('')}</nav>`;
  }

  function render() {
    if (!current()) return;
    const session = state.session;
    const identity = session?.access
      ? `<p class="muted">Connecté comme <strong>${escapeCuratorHtml(session.registrar.displayName)}</strong> · ${permissions().map(permission => escapeCuratorHtml(PERMISSION_LABELS[permission] || permission)).join(' · ')}</p>`
      : '';
    root.innerHTML = `<section class="panel curator-panel" data-screen="curator">
      <div class="topline"><span class="pill">Administration éditoriale</span><button class="link-button small" type="button" data-curator-action="exit">Retour à l’espace parent</button></div>
      <h2>Curateur du catalogue officiel</h2>
      ${identity}
      <p class="curator-warning"><strong>Politique M173 conservée :</strong> la révocation d’une question incluse rend toute la variante indisponible. Les tentatives et progressions personnelles sont conservées.</p>
      ${navigation()}
      <p class="status ${state.error ? 'error' : state.notice ? 'success' : ''}" data-curator-status role="status">${escapeCuratorHtml(state.error || state.notice)}</p>
      <div data-curator-view>${renderView()}</div>
    </section>`;
  }

  function renderView() {
    switch (state.view.name) {
      case 'loading': return '<p>Chargement des habilitations…</p>';
      case 'denied': return '<p data-curator-denied>Ce compte connecté n’est pas un registrateur actif. Aucune donnée de contribution n’est accessible.</p>';
      case 'contributions': return renderContributions();
      case 'detail': return renderDetail();
      case 'new': return renderNewContribution();
      case 'registrars': return renderRegistrars();
      case 'audit': return renderAudit();
      default: return '';
    }
  }

  function renderContributions() {
    const lessons = state.session.lessons || [];
    return `<section data-curator-contributions>
      <h3>Contributions</h3>
      <form class="curator-filters" data-curator-form="filters">
        <label>Statut<select name="status"><option value="">Tous</option>${Object.entries(STATUS_LABELS).filter(([value]) => ['pending', 'in_review', 'ready', 'published', 'rejected', 'revoked'].includes(value)).map(([value, label]) =>
          `<option value="${value}" ${state.filters.status === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
        <label>Leçon<select name="lessonId"><option value="">Toutes</option>${lessons.map(lesson =>
          `<option value="${escapeCuratorHtml(lesson.lessonId)}" ${state.filters.lessonId === lesson.lessonId ? 'selected' : ''}>${escapeCuratorHtml(lesson.level)} · ${escapeCuratorHtml(lesson.subjectId)} · ${escapeCuratorHtml(lesson.title)}</option>`).join('')}</select></label>
        <label>Du<input type="date" name="from" value="${escapeCuratorHtml(state.filters.from)}"></label>
        <label>Au<input type="date" name="to" value="${escapeCuratorHtml(state.filters.to)}"></label>
        <button class="secondary" type="submit">Filtrer</button>
      </form>
      ${state.view.loading ? '<p>Chargement des contributions…</p>' : ''}
      ${!state.view.loading && state.contributions.length === 0 ? '<p class="muted" data-curator-empty>Aucune contribution ne correspond à ces filtres.</p>' : ''}
      <div class="curator-card-list">${state.contributions.map(contribution => `<article class="curator-card">
        <div><strong>${escapeCuratorHtml(contribution.title || contribution.editorialKey)}</strong>
        <span class="pill">${escapeCuratorHtml(statusLabel(contribution.status))}</span></div>
        <p class="small muted">${escapeCuratorHtml(contribution.lessonId)} · ${contribution.questionCount} question(s) · ${escapeCuratorHtml(formatDate(contribution.createdAt))}</p>
        <button class="secondary small" type="button" data-curator-action="detail" data-submission-id="${escapeCuratorHtml(contribution.submissionId)}">Examiner</button>
      </article>`).join('')}</div>
    </section>`;
  }

  function renderEvidence(review) {
    const evidence = review?.evidence || {};
    const sources = Array.isArray(evidence.sources) ? evidence.sources : [];
    return `<details class="curator-evidence"><summary>Preuves et provenance</summary>
      <pre>${escapeCuratorHtml(JSON.stringify(evidence, null, 2))}</pre>
      ${sources.length ? `<ul>${sources.map(source => `<li>${escapeCuratorHtml(source.title)} — ${escapeCuratorHtml(source.publisher)} · ${escapeCuratorHtml(formatDate(source.consultedAt))} · ${escapeCuratorHtml(source.url)}</li>`).join('')}</ul>` : '<p class="small muted">Aucune source externe déclarée.</p>'}
    </details>`;
  }

  function renderReviewForm(contribution, questionIndex) {
    const sourceQuestionId = `q${questionIndex + 1}`;
    const published = contribution.status === 'published';
    const inactive = contribution.status === 'revoked' || contribution.status === 'rejected';
    const canApprove = !published && !inactive && (has(state.session, 'validate_human') || has(state.session, 'validate_automated'));
    const canReject = !published && !inactive && has(state.session, 'validate_human');
    const canRevoke = published && has(state.session, 'revoke');
    if (!canApprove && !canReject && !canRevoke) return '';
    const decisions = [
      ['approved', 'Valider', canApprove],
      ['rejected', 'Refuser', canReject],
      ['revoked', 'Révoquer', canRevoke]
    ].filter(([_value, _label, visible]) => visible);
    return `<form class="curator-review-form" data-curator-form="review" data-source-question-id="${sourceQuestionId}">
      <h5>Décision sur ${sourceQuestionId}</h5>
      <label>Décision<select name="decision">${decisions.map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></label>
      <label>Méthode<select name="method">
        ${has(state.session, 'validate_human') ? '<option value="human">Humaine</option>' : ''}
        ${has(state.session, 'validate_automated') ? '<option value="automated">Automatisée encadrée</option>' : ''}
      </select></label>
      <label>Note pédagogique<textarea name="pedagogicalNote" required maxlength="4000">Réponse et explication examinées.</textarea></label>
      <label>Motif si refus ou révocation<textarea name="reason" maxlength="2000"></textarea></label>
      <label>Expiration facultative<input type="datetime-local" name="expiresAt"></label>
      <label>Preuves JSON pour une validation<textarea class="curator-code" name="evidence" rows="16">${escapeCuratorHtml(evidenceTemplate())}</textarea></label>
      <p class="small muted">Les déclaratifs et les preuves structurelles ne prouvent pas la vérité. Wikipédia ne compte pas comme source indépendante. Le validateur est déduit du compte authentifié côté serveur.</p>
      <button class="secondary" type="submit">Enregistrer la décision</button>
    </form>`;
  }

  function renderDetail() {
    const contribution = state.view.contribution;
    if (!contribution) return '<p>Chargement de la contribution…</p>';
    const latest = latestCuratorReviews(contribution.reviews);
    const approvedCount = [...latest.values()].filter(review => review.status === 'approved').length;
    return `<article data-curator-detail data-submission-id="${escapeCuratorHtml(contribution.submissionId)}">
      <button class="link-button" type="button" data-curator-action="tab" data-tab="contributions">← Retour aux contributions</button>
      <h3>${escapeCuratorHtml(contribution.title)}</h3>
      ${has(state.session, 'contribute') ? `<button class="secondary small" type="button" data-curator-action="correct">Créer une version corrigée</button>` : ''}
      <p><span class="pill">${escapeCuratorHtml(statusLabel(contribution.status))}</span> ${approvedCount}/${contribution.questionCount} question(s) avec dernière décision validée.</p>
      <dl class="curator-metadata">
        <dt>Leçon canonique</dt><dd>${escapeCuratorHtml(contribution.lessonId)}</dd>
        <dt>Clé éditoriale</dt><dd>${escapeCuratorHtml(contribution.editorialKey)}</dd>
        <dt>Registrateur contributeur</dt><dd>${escapeCuratorHtml(contribution.registrar.displayName)}</dd>
        <dt>Droits</dt><dd>${escapeCuratorHtml(contribution.rightsBasis)} — ${escapeCuratorHtml(contribution.rightsNote)}</dd>
        <dt>Note pédagogique</dt><dd>${escapeCuratorHtml(contribution.pedagogicalNote)}</dd>
        <dt>Empreinte source SHA-256</dt><dd><code>${escapeCuratorHtml(contribution.sourcePayloadHash)}</code></dd>
        ${contribution.publishedQuizId ? `<dt>Version officielle</dt><dd><code>${escapeCuratorHtml(contribution.publishedQuizId)}</code> / <code>${escapeCuratorHtml(contribution.publishedQuizVersion)}</code></dd>` : ''}
      </dl>
      ${contribution.reviewNote ? `<p class="curator-warning">${escapeCuratorHtml(contribution.reviewNote)}</p>` : ''}
      <div class="curator-question-list">${contribution.payload.questions.map((question, index) => {
        const sourceQuestionId = `q${index + 1}`;
        const history = contribution.reviews.filter(review => review.sourceQuestionId === sourceQuestionId);
        const currentReview = latest.get(sourceQuestionId);
        return `<section class="curator-question" data-question-id="${sourceQuestionId}">
          <h4>${sourceQuestionId} · ${escapeCuratorHtml(question.q)}</h4>
          <ol>${question.choices.map((choice, choiceIndex) => `<li class="${choiceIndex === question.answer ? 'curator-correct' : ''}">${escapeCuratorHtml(choice)}${choiceIndex === question.answer ? ' — réponse correcte' : ''}</li>`).join('')}</ol>
          <p><strong>Explication :</strong> ${escapeCuratorHtml(question.why)}</p>
          ${question.tip ? `<p><strong>Indice :</strong> ${escapeCuratorHtml(question.tip)}</p>` : ''}
          ${question.contentClassification ? `<p data-classification="${escapeCuratorHtml(question.contentClassification.level)}"><strong>Classification :</strong> ${escapeCuratorHtml(question.contentClassification.level)} — ${escapeCuratorHtml(question.contentClassification.justification)}</p>` : '<p class="small muted">Classification M178 absente : contribution legacy, sans promotion automatique.</p>'}
          ${question.interaction ? `<p><strong>Manipulation guidée :</strong> ${escapeCuratorHtml(question.interaction.instruction)}</p><p class="small"><strong>Bénéfice :</strong> ${escapeCuratorHtml(question.interaction.benefit)}</p>` : ''}
          ${Array.isArray(question.media) ? question.media.map(media => `<figure class="curator-media"><img src="data:${escapeCuratorHtml(media.mimeType)};base64,${escapeCuratorHtml(media.dataBase64)}" alt="${escapeCuratorHtml(media.alt)}" width="${Number(media.width)}" height="${Number(media.height)}"><figcaption>${escapeCuratorHtml(media.mediaId)} · ${escapeCuratorHtml(media.questionVersion)} · ${media.bytes} octets · SHA-256 <code>${escapeCuratorHtml(media.sha256)}</code></figcaption></figure>`).join('') : ''}
          ${question.feedbackByChoice ? `<details><summary>Feedback ciblé</summary><pre>${escapeCuratorHtml(JSON.stringify(question.feedbackByChoice, null, 2))}</pre></details>` : ''}
          ${question.transferCheck ? `<details><summary>Transfert et correction réservés à la revue</summary><pre>${escapeCuratorHtml(JSON.stringify(question.transferCheck, null, 2))}</pre></details>` : ''}
          ${question.sourceRefs ? `<p class="small"><strong>Sources :</strong> ${question.sourceRefs.map(ref => escapeCuratorHtml(ref)).join(' · ')}</p><p class="small"><strong>Provenance :</strong> ${escapeCuratorHtml(question.provenance)}</p>` : ''}
          <p class="small"><strong>État :</strong> ${escapeCuratorHtml(statusLabel(currentReview?.status || 'pending'))} · <strong>Hash :</strong> <code>${escapeCuratorHtml(currentReview?.questionHash)}</code></p>
          ${renderEvidence(currentReview)}
          <details><summary>Historique des décisions (${history.length})</summary>${history.map(review => `<div class="curator-history-row">
            <strong>${escapeCuratorHtml(statusLabel(review.status))}</strong> · ${escapeCuratorHtml(review.method || 'sans méthode')} · ${escapeCuratorHtml(review.validator?.displayName || 'Système')}
            <span class="small muted">${escapeCuratorHtml(formatDate(review.createdAt))}</span>
            <p>${escapeCuratorHtml(review.pedagogicalNote)}</p>${review.reason ? `<p>Motif : ${escapeCuratorHtml(review.reason)}</p>` : ''}
          </div>`).join('')}</details>
          ${renderReviewForm(contribution, index)}
        </section>`;
      }).join('')}</div>
      ${has(state.session, 'administer') && !['published', 'revoked', 'rejected'].includes(contribution.status) ? `<form class="curator-publication" data-curator-form="publish">
        <h4>Publication officielle immuable</h4>
        <p>Seules les questions dont la validation est encore courante seront incluses. Les questions en attente ou refusées seront exclues. Toute modification ultérieure impose une nouvelle contribution et une nouvelle quizVersion.</p>
        <label>Confirmation<input name="confirmation" required autocomplete="off" placeholder="PUBLIER"></label>
        <button class="primary" type="submit">Publier la version officielle</button>
      </form>` : ''}
      ${has(state.session, 'revoke') && contribution.status === 'published' && contribution.publishedQuizId ? `<form class="curator-publication" data-curator-form="revoke-authorization">
        <h4>Révocation globale de cette version</h4>
        <p>La version deviendra indisponible pour toutes les familles après actualisation. Les historiques personnels ne seront pas effacés.</p>
        <label>Confirmation<input name="confirmation" required autocomplete="off" placeholder="REVOQUER"></label>
        <label>Motif obligatoire<textarea name="reason" required maxlength="2000"></textarea></label>
        <button class="secondary" type="submit">Révoquer globalement</button>
      </form>` : ''}
    </article>`;
  }

  function renderNewContribution() {
    const lessons = state.session.lessons || [];
    const correction = state.view.correction || null;
    const payload = correction?.payload || null;
    const selectedLesson = payload?.lessonId || lessons[0]?.lessonId || '';
    return `<section data-curator-new>
      <h3>${correction ? 'Soumettre une version corrigée' : 'Soumettre une contribution privée'}</h3>
      <p>La soumission ne publie rien. Elle sera relue par un autre compte habilité. Les documents sources et les données familiales ne sont pas joints.</p>
      ${correction ? '<p class="curator-warning">La version source reste immuable. Corrige la classification ou le contenu dans le JSON, puis fais valider cette nouvelle contribution indépendamment.</p>' : ''}
      <form class="form" data-curator-form="new-contribution">
        <label>Leçon canonique<select name="lessonId" required>${lessons.map(lesson => `<option value="${escapeCuratorHtml(lesson.lessonId)}" ${lesson.lessonId === selectedLesson ? 'selected' : ''}>${escapeCuratorHtml(lesson.level)} · ${escapeCuratorHtml(lesson.subjectId)} · ${escapeCuratorHtml(lesson.chapterId)} · ${escapeCuratorHtml(lesson.title)}</option>`).join('')}</select></label>
        <label>Clé éditoriale stable<input name="editorialKey" required maxlength="128" pattern="[A-Za-z0-9._:-]+" value="${escapeCuratorHtml(correction?.editorialKey || '')}"></label>
        <label>Titre<input name="title" required maxlength="200" value="${escapeCuratorHtml(payload?.title || '')}"></label>
        <label>Note pédagogique<textarea name="pedagogicalNote" required maxlength="4000">${escapeCuratorHtml(correction ? `Correction versionnée de ${correction.submissionId}. ` : '')}</textarea></label>
        <label>Base des droits<select name="rightsBasis">${['original', 'commissioned', 'licensed', 'public-domain'].map(basis => `<option value="${basis}" ${correction?.rightsBasis === basis ? 'selected' : ''}>${basis}</option>`).join('')}</select></label>
        <label>Note de droits obligatoire<textarea name="rightsNote" required maxlength="2000">${escapeCuratorHtml(correction?.rightsNote || '')}</textarea></label>
        <label class="curator-checkbox"><input type="checkbox" name="rightsConfirmed" required> Je confirme disposer des droits de contribution et de publication.</label>
        <label>Version du contrat pédagogique (facultatif)<input type="number" name="pedagogicalContractVersion" min="1" max="1" step="1" value="${escapeCuratorHtml(payload?.pedagogicalContractVersion || '')}" placeholder="1 pour médias et feedback M177"></label>
        <label>Version de production M178 (facultatif)<input type="number" name="contentProductionVersion" min="1" max="1" step="1" value="${escapeCuratorHtml(payload?.contentProductionVersion || '')}" placeholder="1 pour classification obligatoire"></label>
        <label>Questions JSON (1 à 50)<textarea class="curator-code" name="questions" rows="18" required>${escapeCuratorHtml(payload ? JSON.stringify(payload.questions, null, 2) : questionTemplate())}</textarea></label>
        <button class="primary" type="submit">Soumettre pour revue</button>
      </form>
    </section>`;
  }

  function renderRegistrars() {
    return `<section data-curator-registrars>
      <h3>Registrateurs et habilitations</h3>
      <p>Chaque opération revérifie le compte authentifié, le registrateur actif et la permission. La réactivation ne restaure aucune permission.</p>
      ${state.view.loading ? '<p>Chargement des registrateurs…</p>' : ''}
      <div class="curator-card-list">${state.registrars.map(registrar => `<article class="curator-card" data-registrar-id="${escapeCuratorHtml(registrar.registrarId)}">
        <strong>${escapeCuratorHtml(registrar.displayName)}</strong> <span class="pill">${escapeCuratorHtml(registrar.status)}</span>
        <p class="small muted"><code>${escapeCuratorHtml(registrar.registrarId)}</code></p>
        <ul>${registrar.permissions.map(permission => `<li>${escapeCuratorHtml(PERMISSION_LABELS[permission.permission] || permission.permission)} : ${escapeCuratorHtml(permission.status)}</li>`).join('')}</ul>
        <form class="curator-inline-form" data-curator-form="registrar-permission" data-registrar-id="${escapeCuratorHtml(registrar.registrarId)}">
          <label>Permission<select name="permission">${Object.entries(PERMISSION_LABELS).map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></label>
          <label>État<select name="status"><option value="active">Active</option><option value="revoked">Révoquée</option></select></label>
          <label>Motif<input name="reason" required maxlength="2000"></label>
          <button class="secondary small" type="submit">Appliquer la permission</button>
        </form>
        <form class="curator-inline-form" data-curator-form="registrar-status" data-registrar-id="${escapeCuratorHtml(registrar.registrarId)}">
          <label>État du compte<select name="status"><option value="revoked">Désactiver</option><option value="active">Réactiver</option></select></label>
          <label>Motif si désactivation<input name="reason" maxlength="2000"></label>
          <button class="secondary small" type="submit">Appliquer le statut</button>
        </form>
      </article>`).join('')}</div>
      <form class="form" data-curator-form="register-registrar">
        <h4>Habiliter un compte existant</h4>
        <label>E-mail du compte<input type="email" name="email" required maxlength="254"></label>
        <label>Nom affiché<input name="displayName" required maxlength="120"></label>
        <fieldset><legend>Permissions initiales</legend>${Object.entries(PERMISSION_LABELS).map(([value, label]) => `<label class="curator-checkbox"><input type="checkbox" name="permissions" value="${value}"> ${label}</label>`).join('')}</fieldset>
        <label>Motif de l’habilitation<textarea name="reason" required maxlength="2000"></textarea></label>
        <button class="primary" type="submit">Créer le registrateur</button>
      </form>
    </section>`;
  }

  function renderAudit() {
    return `<section data-curator-audit>
      <h3>Journal append-only</h3>
      <p>La politique d’effacement ou d’anonymisation des contributeurs face à ces journaux n’est pas encore arbitrée. Aucun effacement silencieux n’est proposé.</p>
      <form class="curator-filters" data-curator-form="audit-filters">
        <label>Submission ID<input name="submissionId" value="${escapeCuratorHtml(state.auditFilters.submissionId)}" maxlength="36"></label>
        <label>Quiz ID<input name="quizId" value="${escapeCuratorHtml(state.auditFilters.quizId)}" maxlength="128"></label>
        <label>Limite<input type="number" name="limit" min="1" max="100" value="${escapeCuratorHtml(state.auditFilters.limit)}"></label>
        <button class="secondary" type="submit">Actualiser</button>
      </form>
      ${state.view.loading ? '<p>Chargement de l’audit…</p>' : ''}
      ${!state.view.loading && state.audit.length === 0 ? '<p class="muted" data-curator-empty>Aucun événement ne correspond à ces filtres.</p>' : ''}
      <div class="curator-card-list">${state.audit.map(event => `<article class="curator-card">
        <strong>${escapeCuratorHtml(event.eventType)}</strong>
        <p class="small muted">${escapeCuratorHtml(formatDate(event.createdAt))} · ${escapeCuratorHtml(event.registrar?.displayName || 'Système')}</p>
        ${event.quizId ? `<p class="small"><code>${escapeCuratorHtml(event.quizId)}</code> / <code>${escapeCuratorHtml(event.quizVersion)}</code></p>` : ''}
        <pre>${escapeCuratorHtml(JSON.stringify(event.detail, null, 2))}</pre>
      </article>`).join('')}</div>
    </section>`;
  }

  async function loadContributions() {
    state.view = { name: 'contributions', loading: true };
    state.error = '';
    render();
    try {
      const result = await runtime.getCuratorContributions(state.filters);
      if (!current()) return;
      state.contributions = result.contributions;
      state.view = { name: 'contributions', loading: false };
    } catch (error) {
      if (!current()) return;
      state.view = { name: 'contributions', loading: false };
      setError(error);
    }
    render();
  }

  async function loadDetail(submissionId) {
    state.view = { name: 'detail', contribution: null };
    state.error = '';
    render();
    try {
      const result = await runtime.getCuratorContribution(submissionId);
      if (!current()) return;
      state.view = { name: 'detail', contribution: result.contribution };
    } catch (error) {
      if (!current()) return;
      state.view = { name: 'contributions', loading: false };
      await loadContributions();
      if (!current()) return;
      setError(error);
      render();
      return;
    }
    render();
  }

  async function loadRegistrars() {
    state.view = { name: 'registrars', loading: true };
    render();
    try {
      const result = await runtime.getCuratorRegistrars();
      if (!current()) return;
      state.registrars = result.registrars;
      state.view = { name: 'registrars', loading: false };
      state.notice = 'Habilitations actualisées.';
    } catch (error) {
      if (!current()) return;
      state.view = { name: 'registrars', loading: false };
      setError(error);
    }
    render();
  }

  async function loadAudit() {
    state.view = { name: 'audit', loading: true };
    render();
    try {
      const result = await runtime.getCuratorAudit(state.auditFilters);
      if (!current()) return;
      state.audit = result.events;
      state.view = { name: 'audit', loading: false };
    } catch (error) {
      if (!current()) return;
      state.view = { name: 'audit', loading: false };
      setError(error);
    }
    render();
  }

  async function perform(button, operation, success) {
    button.disabled = true;
    state.error = '';
    state.notice = '';
    try {
      const result = await operation();
      if (!current()) return;
      state.notice = 'Opération enregistrée.';
      await success(result);
    } catch (error) {
      if (!current()) return;
      setError(error);
      render();
    }
  }

  async function handleSubmit(event) {
    const form = event.target.closest('form[data-curator-form]');
    if (!form) return;
    event.preventDefault();
    const kind = form.dataset.curatorForm;
    const data = new FormData(form);
    const button = form.querySelector('button[type="submit"]');
    if (kind === 'filters') {
      state.filters = {
        status: String(data.get('status') || ''), lessonId: String(data.get('lessonId') || ''),
        from: data.get('from') ? new Date(`${data.get('from')}T00:00:00.000Z`).toISOString() : '',
        to: data.get('to') ? new Date(`${data.get('to')}T23:59:59.999Z`).toISOString() : ''
      };
      await loadContributions();
      return;
    }
    if (kind === 'audit-filters') {
      state.auditFilters = {
        submissionId: String(data.get('submissionId') || ''), quizId: String(data.get('quizId') || ''),
        limit: Number(data.get('limit') || 50)
      };
      await loadAudit();
      return;
    }
    if (kind === 'new-contribution') {
      await perform(button, async () => {
        const lesson = state.session.lessons.find(item => item.lessonId === String(data.get('lessonId')));
        const questions = parseCuratorJson(String(data.get('questions')), 'Questions');
        const payload = buildCuratorContributionPayload(lesson, String(data.get('title')), questions, {
          pedagogicalContractVersion: String(data.get('pedagogicalContractVersion') || ''),
          contentProductionVersion: String(data.get('contentProductionVersion') || '')
        });
        return await runtime.submitCuratorContribution({
          lessonId: lesson.lessonId,
          editorialKey: String(data.get('editorialKey')),
          pedagogicalNote: String(data.get('pedagogicalNote')),
          rights: {
            basis: String(data.get('rightsBasis')), note: String(data.get('rightsNote')),
            confirmed: data.get('rightsConfirmed') === 'on'
          },
          payload
        });
      }, async result => {
        await loadDetail(result.contribution.submissionId);
      });
      return;
    }
    if (kind === 'review') {
      const submissionId = state.view.contribution?.submissionId;
      const decision = String(data.get('decision'));
      await perform(button, async () => {
        const expires = String(data.get('expiresAt') || '');
        return await runtime.reviewCuratorQuestion(submissionId, {
          sourceQuestionId: form.dataset.sourceQuestionId,
          decision,
          method: decision === 'approved' ? String(data.get('method') || 'human') : undefined,
          pedagogicalNote: String(data.get('pedagogicalNote')),
          reason: String(data.get('reason') || ''),
          evidence: decision === 'approved' ? parseCuratorJson(String(data.get('evidence')), 'Preuves') : undefined,
          expiresAt: decision === 'approved' && expires ? new Date(expires).toISOString() : null
        });
      }, async () => {
        await loadDetail(submissionId);
      });
      return;
    }
    if (kind === 'publish') {
      const submissionId = state.view.contribution?.submissionId;
      await perform(button, async () => await runtime.publishCuratorContribution(submissionId, String(data.get('confirmation'))), async () => {
        await loadDetail(submissionId);
      });
      return;
    }
    if (kind === 'revoke-authorization') {
      const contribution = state.view.contribution;
      await perform(button, async () => await runtime.revokeCuratorAuthorization(contribution.publishedQuizId, contribution.publishedQuizVersion, {
        confirmation: String(data.get('confirmation')), reason: String(data.get('reason'))
      }), async () => {
        await loadDetail(contribution.submissionId);
      });
      return;
    }
    if (kind === 'register-registrar') {
      await perform(button, async () => await runtime.registerCuratorRegistrar({
        email: String(data.get('email')), displayName: String(data.get('displayName')),
        permissions: data.getAll('permissions').map(String), reason: String(data.get('reason'))
      }), async () => {
        await loadRegistrars();
      });
      return;
    }
    if (kind === 'registrar-permission') {
      await perform(button, async () => await runtime.setCuratorRegistrarPermission(form.dataset.registrarId, {
        permission: String(data.get('permission')), status: String(data.get('status')), reason: String(data.get('reason'))
      }), async () => {
        await loadRegistrars();
      });
      return;
    }
    if (kind === 'registrar-status') {
      await perform(button, async () => await runtime.setCuratorRegistrarStatus(form.dataset.registrarId, {
        status: String(data.get('status')), reason: String(data.get('reason') || '')
      }), async () => {
        await loadRegistrars();
      });
    }
  }

  async function handleClick(event) {
    const button = event.target.closest('button[data-curator-action]');
    if (!button) return;
    const action = button.dataset.curatorAction;
    if (action === 'exit') {
      onExit();
      return;
    }
    if (action === 'detail') {
      await loadDetail(button.dataset.submissionId);
      return;
    }
    if (action === 'correct') {
      const contribution = state.view.contribution;
      if (!contribution || !has(state.session, 'contribute')) return;
      state.error = '';
      state.notice = '';
      state.view = { name: 'new', correction: contribution };
      render();
      return;
    }
    if (action === 'tab') {
      state.error = '';
      state.notice = '';
      const tab = button.dataset.tab;
      if (tab === 'contributions') await loadContributions();
      else if (tab === 'registrars') await loadRegistrars();
      else if (tab === 'audit') await loadAudit();
      else {
        state.view = { name: tab };
        render();
      }
    }
  }

  root.addEventListener('click', handleClick);
  root.addEventListener('submit', handleSubmit);
  render();
  (async () => {
    try {
      const session = await runtime.getCuratorSession();
      if (!current()) return;
      state.session = session;
      state.view = { name: session.access ? 'contributions' : 'denied' };
      render();
      if (session.access) await loadContributions();
    } catch (error) {
      if (!current()) return;
      state.view = { name: 'denied' };
      setError(error);
      render();
    }
  })();

  return () => {
    state.disposed = true;
    root.removeEventListener('click', handleClick);
    root.removeEventListener('submit', handleSubmit);
  };
}
