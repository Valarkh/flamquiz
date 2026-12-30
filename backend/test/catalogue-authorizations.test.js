import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCatalogueEvidence } from '../src/catalogue-authorizations.js';

const NOW = new Date('2026-12-30T12:00:00.000Z');

function independentSources() {
  return [
    {
      url: 'https://education.example.fr/fact',
      title: 'Référentiel scolaire',
      publisher: 'Ministère exemple',
      consultedAt: '2026-12-29T10:00:00.000Z',
      independent: true,
      role: 'domain',
      independenceGroup: 'ministry',
      conclusion: 'concordant',
      supportsAnswer: true,
      supportsExplanation: true
    },
    {
      url: 'https://university.example.org/fact',
      title: 'Publication universitaire',
      publisher: 'Université exemple',
      consultedAt: '2026-12-29T11:00:00.000Z',
      independent: true,
      role: 'domain',
      independenceGroup: 'university',
      conclusion: 'concordant',
      supportsAnswer: true,
      supportsExplanation: true
    }
  ];
}

function automatedEvidence() {
  return {
    answerCorroborated: true,
    explanationCorroborated: true,
    contextChecked: true,
    contradictionsChecked: true,
    factClass: 'simple',
    sensitivity: 'none',
    complexity: 'simple',
    ambiguity: 'none',
    contradictions: 'none',
    sources: independentSources()
  };
}

test('automated catalogue validation accepts two concordant independent domain sources', () => {
  assert.equal(validateCatalogueEvidence('automated', 'protocol-v1', automatedEvidence(), { approvedAt: NOW, now: NOW }), true);
});

test('human catalogue validation records sensitive contradictory review and resolution', () => {
  const evidence = {
    ...automatedEvidence(),
    factClass: 'complex',
    sensitivity: 'health',
    complexity: 'complex',
    ambiguity: 'present',
    contradictions: 'present',
    contradictionResolution: 'La source académique Datation-2026 tranche le contexte historique.',
    reviewNote: 'Revue humaine documentée par un valideur pédagogique.',
    sources: []
  };
  assert.equal(validateCatalogueEvidence('human', 'curator-17', evidence, { approvedAt: NOW, now: NOW }), true);
});

test('automated catalogue validation rejects insufficient, dependent and Wikipedia-only provenance', () => {
  const insufficient = automatedEvidence();
  insufficient.sources = insufficient.sources.slice(0, 1);
  assert.throws(() => validateCatalogueEvidence('automated', 'protocol-v1', insufficient, { approvedAt: NOW, now: NOW }),
    error => error?.code === 'CATALOGUE_INSUFFICIENT_INDEPENDENT_SOURCES');
  const dependent = automatedEvidence();
  dependent.sources[1].independenceGroup = 'ministry';
  assert.throws(() => validateCatalogueEvidence('automated', 'protocol-v1', dependent, { approvedAt: NOW, now: NOW }),
    error => error?.code === 'CATALOGUE_INSUFFICIENT_INDEPENDENT_SOURCES');
  const wikipedia = automatedEvidence();
  wikipedia.sources[1].publisher = 'Wikipedia';
  assert.throws(() => validateCatalogueEvidence('automated', 'protocol-v1', wikipedia, { approvedAt: NOW, now: NOW }),
    error => error?.code === 'CATALOGUE_INSUFFICIENT_INDEPENDENT_SOURCES');
  const contradictory = automatedEvidence();
  contradictory.sources[1].conclusion = 'contradictoire';
  assert.throws(() => validateCatalogueEvidence('automated', 'protocol-v1', contradictory, { approvedAt: NOW, now: NOW }),
    error => error?.code === 'CATALOGUE_INSUFFICIENT_INDEPENDENT_SOURCES');
});

test('automated catalogue validation rejects contradiction, sensitive context and uncorroborated explanations', () => {
  const contradiction = automatedEvidence();
  contradiction.contradictions = 'present';
  assert.throws(() => validateCatalogueEvidence('automated', 'protocol-v1', contradiction, { approvedAt: NOW, now: NOW }),
    error => error?.code === 'CATALOGUE_HUMAN_VALIDATION_REQUIRED');
  const sensitive = automatedEvidence();
  sensitive.sensitivity = 'health';
  assert.throws(() => validateCatalogueEvidence('automated', 'protocol-v1', sensitive, { approvedAt: NOW, now: NOW }),
    error => error?.code === 'CATALOGUE_HUMAN_VALIDATION_REQUIRED');
  const explanation = automatedEvidence();
  explanation.explanationCorroborated = false;
  assert.throws(() => validateCatalogueEvidence('automated', 'protocol-v1', explanation, { approvedAt: NOW, now: NOW }),
    error => error?.code === 'CATALOGUE_EVIDENCE_INVALID');
});

test('catalogue evidence rejects future consultation and approval dates', () => {
  const futureSource = automatedEvidence();
  futureSource.sources[0].consultedAt = '2026-12-30T13:00:00.000Z';
  assert.throws(() => validateCatalogueEvidence('automated', 'protocol-v1', futureSource, { approvedAt: NOW, now: NOW }),
    error => error?.code === 'CATALOGUE_EVIDENCE_INVALID');
  assert.throws(() => validateCatalogueEvidence('automated', 'protocol-v1', automatedEvidence(), {
    approvedAt: new Date('2026-12-30T13:00:00.000Z'), now: NOW
  }), error => error?.code === 'CATALOGUE_EVIDENCE_INVALID');
});
