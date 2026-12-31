import test from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeCuratorHtml,
  curatorErrorMessage,
  parseCuratorJson,
  buildCuratorContributionPayload,
  latestCuratorReviews
} from '../../src/curator.js';

const lesson = {
  lessonId: '6e.maths.nombres-et-calculs.calcul',
  level: '6e',
  subjectId: 'Maths',
  chapterId: 'Nombres et calculs',
  title: 'Calcul'
};

test('curator escape le contenu éditorial avant insertion HTML', () => {
  assert.equal(escapeCuratorHtml('<img src=x onerror="alert(1)"> & \'texte\''), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &#39;texte&#39;');
});

test('curator construit le payload depuis la leçon canonique sans identifiant client privé', () => {
  const questions = [{ q: 'Question ?', choices: ['A', 'B'], answer: 0, why: 'Explication.' }];
  const payload = buildCuratorContributionPayload(lesson, '  Titre  ', questions);
  assert.equal(payload.title, 'Titre');
  assert.equal(payload.lessonId, lesson.lessonId);
  assert.equal(payload.subjectId, 'Maths');
  assert.equal(payload.levelId, '6e');
  assert.equal(payload.chapterId, 'Nombres et calculs');
  assert.equal(payload.quizType, 'training');
  assert.equal(payload.train, true);
  assert.equal(payload.best, null);
  assert.equal(payload.questions, questions);
  for (const key of ['id', 'quizId', 'quizVersion', 'familyId', 'profileId', 'contentScope', 'registrarId', 'contributionId']) {
    assert.equal(Object.hasOwn(payload, key), false, key);
  }
});

test('curator rend la version du contrat pédagogique explicite sans changer les anciens payloads', () => {
  const questions = [{ q: 'Question ?', choices: ['A', 'B'], answer: 0, why: 'Explication.' }];
  const legacy = buildCuratorContributionPayload(lesson, 'Titre', questions);
  assert.equal(Object.hasOwn(legacy, 'pedagogicalContractVersion'), false);
  const current = buildCuratorContributionPayload(lesson, 'Titre', questions, { pedagogicalContractVersion: '1' });
  assert.equal(current.pedagogicalContractVersion, 1);
  assert.equal(current.questions, questions);
});

test('curator rend la production M178 explicite sans changer les anciens payloads', () => {
  const questions = [{ q: 'Question ?', choices: ['A', 'B'], answer: 0, why: 'Explication.' }];
  const legacy = buildCuratorContributionPayload(lesson, 'Titre', questions);
  assert.equal(Object.hasOwn(legacy, 'contentProductionVersion'), false);
  const current = buildCuratorContributionPayload(lesson, 'Titre', questions, { contentProductionVersion: '1' });
  assert.equal(current.contentProductionVersion, 1);
  assert.equal(current.questions, questions);
  assert.match(curatorErrorMessage({ code: 'CATALOGUE_CLASSIFICATION_CHECK_REQUIRED' }), /classification/i);
});

test('curator refuse un contenu vide ou supérieur à cinquante questions', () => {
  assert.throws(() => buildCuratorContributionPayload(lesson, '', []), error => error.code === 'CATALOGUE_SUBMISSION_INVALID');
  assert.throws(() => buildCuratorContributionPayload(lesson, 'Titre', Array.from({ length: 51 }, () => ({}))), error => error.code === 'CATALOGUE_SUBMISSION_INVALID');
  assert.throws(() => buildCuratorContributionPayload(null, 'Titre', [{}]), error => error.code === 'CATALOGUE_SUBMISSION_INVALID');
});

test('curator conserve la dernière décision append-only par question source', () => {
  const latest = latestCuratorReviews([
    { sourceQuestionId: 'q1', status: 'pending', reviewId: 1 },
    { sourceQuestionId: 'q2', status: 'approved', reviewId: 2 },
    { sourceQuestionId: 'q1', status: 'approved', reviewId: 3 },
    { sourceQuestionId: 'q1', status: 'revoked', reviewId: 4 }
  ]);
  assert.equal(latest.size, 2);
  assert.equal(latest.get('q1').reviewId, 4);
  assert.equal(latest.get('q1').status, 'revoked');
  assert.equal(latest.get('q2').status, 'approved');
});

test('curator distingue un JSON malformé et expose des erreurs métier lisibles', () => {
  assert.throws(() => parseCuratorJson('{bad'), error => error.code === 'CATALOGUE_JSON_INVALID');
  assert.deepEqual(parseCuratorJson('{"sources":[]}'), { sources: [] });
  assert.match(curatorErrorMessage({ code: 'CATALOGUE_CONFLICT_OF_INTEREST' }), /ne peut pas relire/);
  assert.match(curatorErrorMessage({ code: 'CATALOGUE_INSUFFICIENT_INDEPENDENT_SOURCES' }), /deux sources/i);
  assert.equal(curatorErrorMessage({ code: 'UNKNOWN', message: 'Message serveur' }), 'Message serveur');
});
