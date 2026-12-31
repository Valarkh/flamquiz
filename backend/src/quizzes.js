import { createHash } from 'node:crypto';
import { canonicalize } from '../../prototype-local/m153-quiz-completion/src/canonical.js';
import { computeQuizOutcome, identifier } from '../../prototype-local/m153-quiz-completion/src/model.js';
import { lockActiveSession } from './auth.js';
import { assert } from './http.js';
import {
  isValidClassificationEnrichment,
  isValidContentClassification,
  isValidInteraction,
  isValidMediaDigest
} from '../../runtime/src/content-classification.js';

function normalizeQuiz(principal, body, profileLevel) {
  assert(body && typeof body === 'object' && !Array.isArray(body), 400, 'INVALID_QUIZ', 'quiz body must be an object');
  const quizId = identifier(body.quizId, 'quizId');
  assert(!quizId.startsWith('catalogue-'), 403, 'CATALOGUE_IDENTITY_RESERVED', 'catalogue quiz identities are reserved for the official registry');
  const chapterId = identifier(body.chapterId, 'chapterId');
  const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 120) : quizId;
  const subjects = new Set(['Maths', 'Français', 'Histoire', 'Géographie', 'Sciences', 'Anglais', 'Autres']);
  const subject = subjects.has(body.subject) ? body.subject : 'Autres';
  // M165.1 — le niveau est imposed par le SERVER (colonne profiles.level), jamais cru sur
  // une valeur fournie librement par le client : body.level est ignoré pour certifier.
  const level = typeof profileLevel === 'string' && profileLevel ? profileLevel : null;
  // M165 — identifiant stable de leçon (optionnel) : métadonnée pédagogique de la version immuable.
  // Jamais déduit du titre côté serveur ; les tentative sans lessonId connu du catalogue sont
  // exclues de la progression des leçons par le moteur.
  const lessonId = body.lessonId === undefined || body.lessonId === null ? null : identifier(body.lessonId, 'lessonId');
  const requestedQuizType = ['photo', 'training', 'revision', 'bonus'].includes(body.quizType) ? body.quizType : 'photo';
  const quizType = body.bonus === true && requestedQuizType === 'photo' ? 'bonus' : requestedQuizType;
  assert(Array.isArray(body.questions) && body.questions.length > 0 && body.questions.length <= 100, 400, 'INVALID_QUIZ', 'quiz must contain between 1 and 100 questions');
  const questions = body.questions.map(question => {
    assert(question && typeof question === 'object' && !Array.isArray(question), 400, 'INVALID_QUIZ', 'question is invalid');
    const id = identifier(question.id, 'question id');
    assert(Array.isArray(question.choices) && question.choices.length >= 2 && question.choices.length <= 4, 400, 'INVALID_QUIZ', 'question choices are invalid');
    const choices = question.choices.map(choice => {
      assert(choice && typeof choice === 'object' && !Array.isArray(choice), 400, 'INVALID_QUIZ', 'choice is invalid');
      return { id: identifier(choice.id, 'choice id') };
    });
    const correctChoiceId = identifier(question.correctChoiceId, 'correctChoiceId');
    assert(choices.some(choice => choice.id === correctChoiceId), 400, 'INVALID_QUIZ', 'correct choice is not in the choices');
    const hasMedia = Array.isArray(question.mediaDigest) && question.mediaDigest.length > 0;
    assert(question.contentClassification === undefined || isValidContentClassification(question.contentClassification),
      400, 'INVALID_QUIZ', 'question classification is invalid');
    assert(question.interaction === undefined || isValidInteraction(question.interaction),
      400, 'INVALID_QUIZ', 'question interaction is invalid');
    assert(question.mediaDigest === undefined || isValidMediaDigest(question.mediaDigest),
      400, 'INVALID_QUIZ', 'question media digest is invalid');
    assert(question.contentClassification === undefined || isValidClassificationEnrichment(question.contentClassification, {
      hasMedia,
      hasInteraction: question.interaction !== undefined,
      mediaRequired: hasMedia
    }), 400, 'INVALID_QUIZ', 'question classification does not match its enrichment');
    assert(question.contentClassification !== undefined || question.interaction === undefined,
      400, 'INVALID_QUIZ', 'interaction requires an explicit classification');
    return {
      id,
      points: 1,
      choices,
      correctChoiceId,
      ...(question.contentClassification !== undefined ? { contentClassification: question.contentClassification } : {}),
      ...(question.interaction !== undefined ? { interaction: question.interaction } : {}),
      ...(question.mediaDigest !== undefined ? { mediaDigest: question.mediaDigest } : {})
    };
  });
  assert(new Set(questions.map(question => question.id)).size === questions.length, 400, 'INVALID_QUIZ', 'question ids must be unique');
  const reward = { bonus: body.bonus === true || quizType === 'bonus' || quizType === 'training', thresholds: [] };
  const versionPayload = { title, subject, level, quizType, chapterId, lessonId, questions, reward };
  const quizVersion = 'v-' + createHash('sha256').update(canonicalize(versionPayload), 'utf8').digest('hex');
  const quiz = { id: quizId, version: quizVersion, familyId: principal.familyId, profileId: principal.profileId, title, subject, level, quizType, chapterId, lessonId, questions, reward };
  computeQuizOutcome(quiz, {
    familyId: principal.familyId,
    profileId: principal.profileId,
    quizId,
    quizVersion,
    answers: questions.map(question => ({ questionId: question.id, choiceId: question.correctChoiceId }))
  });
  return { quiz, versionPayload };
}

export async function publishQuizVersion(sql, principal, body, { levelOverride, tx: outerTx } = {}) {
  // M165.1 — niveau lu côté serveur ; levelOverride est réservé aux republications serveur
  // (updateQuizMetadata) qui préservent le niveau d'origine de la version source.
  // M168 — outerTx permet une finalisation atomique dans une transaction appelante
  // (génération IA : publication + document + registre + quota en une seule transaction).
  const reader = outerTx || sql;
  const levelRows = await reader`
    select level from flamquiz.profiles where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
  `;
  assert(levelRows[0], 404, 'PROFILE_NOT_FOUND', 'profile not found');
  const profileLevel = levelOverride ?? (typeof levelRows[0].level === 'string' ? levelRows[0].level : '6e');
  const { quiz, versionPayload } = normalizeQuiz(principal, body, profileLevel);
  const publish = async tx => {
    await lockActiveSession(tx, principal);
    await tx`
      select profile_id from flamquiz.profile_aggregates
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
      for update
    `;
    const existing = await tx`
      select title, subject, level, quiz_type, chapter_id, lesson_id, questions, reward
      from flamquiz.quiz_versions
      where family_id = ${principal.familyId}
        and profile_id = ${principal.profileId}
        and quiz_id = ${quiz.id}
        and quiz_version = ${quiz.version}
    `;
    if (existing[0]) {
      assert(
        canonicalize({
          title: existing[0].title,
          subject: existing[0].subject,
          level: existing[0].level,
          quizType: existing[0].quiz_type,
          chapterId: existing[0].chapter_id,
          lessonId: existing[0].lesson_id ?? null,
          questions: existing[0].questions,
          reward: existing[0].reward
        }) === canonicalize(versionPayload),
        409, 'QUIZ_VERSION_CONFLICT', 'immutable quiz version already exists with different content'
      );
      return { quizId: quiz.id, quizVersion: quiz.version, chapterId: quiz.chapterId, questionCount: quiz.questions.length, duplicate: true };
    }
    // A quiz identity keeps one chapter across every published version. Older versions
    // can still be played from an offline cache after a metadata update, so allowing a
    // chapter move before the first recorded attempt could still create mixed history later.
    // The profile aggregate lock serializes concurrent publications and completions.
    const priorChapters = await tx`
      select distinct chapter_id
      from flamquiz.quiz_versions
      where family_id = ${principal.familyId}
        and profile_id = ${principal.profileId}
        and quiz_id = ${quiz.id}
    `;
    assert(
      priorChapters.every(row => row.chapter_id === quiz.chapterId),
      409, 'QUIZ_CHAPTER_IMMUTABLE', 'quiz chapter is immutable across versions; publish a new quiz identity to move chapters'
    );
    await tx`
      insert into flamquiz.quiz_versions(
        family_id, profile_id, quiz_id, quiz_version, title, subject, level, quiz_type,
        chapter_id, lesson_id, questions, reward
      ) values (
        ${principal.familyId}, ${principal.profileId}, ${quiz.id}, ${quiz.version},
        ${quiz.title}, ${quiz.subject}, ${quiz.level}, ${quiz.quizType},
        ${quiz.chapterId}, ${quiz.lessonId}, ${tx.json(quiz.questions)}::jsonb, ${tx.json(quiz.reward)}::jsonb
      )
    `;
    return { quizId: quiz.id, quizVersion: quiz.version, chapterId: quiz.chapterId, questionCount: quiz.questions.length, duplicate: false };
  };
  return outerTx ? await publish(outerTx) : await sql.begin(publish);
}


export async function updateQuizMetadata(sql, principal, quizIdValue, body) {
  const quizId = identifier(quizIdValue, 'quizId');
  const sourceVersion = identifier(body.quizVersion, 'quizVersion');
  const sourceRows = await sql`
    select title, subject, level, quiz_type, chapter_id, lesson_id, questions, reward
    from flamquiz.quiz_versions
    where family_id = ${principal.familyId}
      and profile_id = ${principal.profileId}
      and quiz_id = ${quizId}
      and quiz_version = ${sourceVersion}
  `;
  assert(sourceRows[0], 404, 'QUIZ_VERSION_NOT_FOUND', 'source quiz version was not found');
  const source = sourceRows[0];
  return publishQuizVersion(sql, principal, {
    quizId,
    chapterId: body.chapterId ?? source.chapter_id,
    title: body.title ?? source.title ?? quizId,
    subject: body.subject ?? source.subject ?? 'Autres',
    level: body.level ?? source.level ?? null,
    lessonId: body.lessonId ?? source.lesson_id ?? null,
    quizType: source.quiz_type,
    bonus: source.reward?.bonus === true,
    questions: source.questions
  }, { levelOverride: typeof source.level === 'string' ? source.level : null });
}
