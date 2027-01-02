import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { aggregateResults, evaluateQuiz, failureQuality } from './quality.mjs';
import { renderCsv, renderReport, writeManifest } from './report.mjs';

function reviewInput(records) {
  const lines = ['# Revue pédagogique après correction du validateur', ''];
  for (const record of records) {
    lines.push(`## Appel ${record.callIndex} — ${record.caseId} — passage ${record.pass} — profil ${record.profile}`, '');
    lines.push(`HTTP ${record.httpStatus ?? 'n/a'}; erreur ${record.error?.code ?? 'aucune'}; statut ${record.quality.status}.`, '');
    for (const [index, question] of (record.rawQuiz?.questions ?? []).entries()) {
      const normalized = record.quiz?.questions?.[index];
      lines.push(
        `### ${question.sourceId ?? index + 1}`,
        '',
        `- Q : ${question.q}`,
        `- Choix : ${JSON.stringify(question.choices)}`,
        `- Réponse marquée : ${JSON.stringify(normalized?.choices?.[normalized?.answer])}`,
        `- Explication : ${question.why}`,
        `- Astuce : ${question.tip}`,
        `- Contrôles : ${JSON.stringify(record.quality.details?.[index] ?? {})}`,
        ''
      );
    }
  }
  return lines.join('\n');
}

function main() {
  const [inputPath, outputDirectory, runId] = process.argv.slice(2);
  if (!inputPath || !outputDirectory || !runId) throw new Error('usage: reevaluate.mjs RESULTS_JSON OUTPUT_DIR RUN_ID');
  if (path.dirname(path.resolve(inputPath)) === path.resolve(outputDirectory)) throw new Error('Output must preserve the original artifact directory');
  const document = JSON.parse(readFileSync(inputPath, 'utf8'));
  if (document.summary?.run?.dryRun !== false) throw new Error('Mocked results cannot be reevaluated as real evidence');
  const cases = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8')).cases;
  const records = document.records.map(record => {
    const caseDefinition = cases.find(candidate => candidate.id === record.caseId);
    if (!caseDefinition) throw new Error(`Unknown case ${record.caseId}`);
    const quality = record.quiz && record.rawQuiz
      ? evaluateQuiz(caseDefinition, record.quiz, record.rawQuiz)
      : failureQuality(record.error?.code ?? 'INVALID_RAW_RESPONSE');
    return { ...record, originalQuality: record.quality, quality };
  });
  const summary = aggregateResults(cases, document.compression, records);
  summary.run = { ...document.summary.run };
  summary.reevaluation = {
    sourceRunId: runId,
    newApiCalls: 0,
    reason: 'Normalize equivalent mathematical phrasing; preserve null token measurements; separate timeouts from demonstrated quality losses.',
    originalAutomatedPasses: document.summary.overall.automatedPasses,
    reevaluatedAutomatedPasses: summary.overall.automatedPasses
  };
  mkdirSync(outputDirectory, { recursive: true });
  writeFileSync(path.join(outputDirectory, 'results-reevaluated.json'), JSON.stringify({ summary, compression: document.compression, records }, null, 2) + '\n');
  writeFileSync(path.join(outputDirectory, 'summary-reevaluated.json'), JSON.stringify(summary, null, 2) + '\n');
  writeFileSync(path.join(outputDirectory, 'results-reevaluated.csv'), renderCsv(records));
  const report = renderReport({
    dryRun: false,
    headSha: document.summary.run.headSha,
    referenceSha: document.summary.run.referenceSha,
    cases,
    compression: document.compression,
    records,
    summary
  });
  writeFileSync(path.join(outputDirectory, 'report-reevaluated.md'), `---\nsource_run_id: ${runId}\nnew_api_calls: 0\n---\n\n${report}\n`);
  writeFileSync(path.join(outputDirectory, 'review-input-reevaluated.md'), reviewInput(records));
  const manifestEntries = writeManifest(outputDirectory);
  console.log(JSON.stringify({
    runId,
    newApiCalls: 0,
    originalAutomatedPasses: document.summary.overall.automatedPasses,
    reevaluatedAutomatedPasses: summary.overall.automatedPasses,
    http200Count: summary.overall.http200Count,
    timeoutCount: summary.overall.timeoutCount,
    manifestEntries
  }));
}

try {
  main();
} catch (error) {
  console.error(JSON.stringify({ fatal: { code: error.name, message: error.message } }));
  process.exitCode = 1;
}
