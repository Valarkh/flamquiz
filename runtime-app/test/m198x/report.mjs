import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

function number(value, digits = 2) {
  return typeof value === 'number' && Number.isFinite(value) ? value.toFixed(digits) : 'n/a';
}

function percent(value) {
  return typeof value === 'number' && Number.isFinite(value) ? `${value >= 0 ? '+' : ''}${value.toFixed(2)} %` : 'n/a';
}

function dimensions(images) {
  return images.map(image => `${image.width}×${image.height}`).join(' + ') || 'n/a';
}

export function renderReport({ dryRun, headSha, referenceSha, cases, compression, records, summary }) {
  const lines = [
    '# M198.X — Benchmark de compression des photos Mistral',
    '',
    dryRun
      ? '**DRY RUN ENTIÈREMENT MOCKÉ — AUCUNE PREUVE RÉELLE DE TOKENS, LATENCE OU QUALITÉ.**'
      : '**Résultats automatiques sur vraies générations. La revue pédagogique humaine reste requise avant tout verdict final.**',
    '',
    `- SHA candidat : \`${headSha}\``,
    `- SHA du compresseur de référence A : \`${referenceSha}\``,
    '- Profil A : 1600 px, JPEG 0,85.',
    '- Profil B : 1280 px, JPEG 0,82.',
    `- Appels réels tentés : ${records.filter(record => !record.dryRun).length}.`,
    `- Taux de validation automatique : ${number(summary.overall.automatedValidationRatePercent)} %.`,
    `- Réduction moyenne du poids : ${number(summary.overall.averageWeightReductionPercent)} %.`,
    `- Réduction moyenne des tokens d’entrée : ${number(summary.overall.averageInputTokenReductionPercent)} %.`,
    `- Évolution moyenne des tokens totaux : ${percent(summary.overall.averageTotalTokenEvolutionPercent)}.`,
    `- Évolution moyenne de la latence : ${percent(summary.overall.averageLatencyEvolutionPercent)}.`,
    `- Pertes automatiques B par rapport à A : ${summary.overall.qualityLossCount}.`,
    '',
    'Les moyennes de tokens et de latence sont calculées sur les passages disponibles. Les pourcentages moyens par image ne sont pas des économies monétaires mesurées.',
    ''
  ];
  for (const item of summary.perCase) {
    const caseDefinition = cases.find(candidate => candidate.id === item.caseId);
    const left = item.profiles.A;
    const right = item.profiles.B;
    lines.push(
      `## ${item.caseId}`,
      '',
      '| Mesure | Profil A | Profil B | Écart B/A |',
      '|---|---:|---:|---:|',
      `| Poids de l’image | ${left.weightBytes ?? 'n/a'} o | ${right.weightBytes ?? 'n/a'} o | ${number(item.deltas.weightReductionPercent)} % de réduction |`,
      `| Dimensions | ${dimensions(left.dimensions)} | ${dimensions(right.dimensions)} | — |`,
      `| Tokens d’entrée moyens | ${number(left.averageInputTokens)} | ${number(right.averageInputTokens)} | ${number(item.deltas.inputTokenReductionPercent)} % de réduction |`,
      `| Tokens de sortie moyens | ${number(left.averageOutputTokens)} | ${number(right.averageOutputTokens)} | ${percent(percentChange(left.averageOutputTokens, right.averageOutputTokens))} |`,
      `| Tokens totaux moyens | ${number(left.averageTotalTokens)} | ${number(right.averageTotalTokens)} | ${percent(item.deltas.totalTokenEvolutionPercent)} |`,
      `| Latence moyenne | ${number(left.averageLatencyMs)} ms | ${number(right.averageLatencyMs)} ms | ${percent(item.deltas.latencyEvolutionPercent)} |`,
      `| Passages automatiques valides | ${left.automatedPasses}/${left.sampledPasses} | ${right.automatedPasses}/${right.sampledPasses} | Revue humaine requise |`,
      `| Questions avec réponse/source automatiques valides | ${left.validQuestions} | ${right.validQuestions} | ${caseDefinition.subject} |`,
      `| Qualité pédagogique finale | PENDING | PENDING | Non validée automatiquement |`,
      ''
    );
  }
  lines.push(
    '## Limites',
    '',
    '- Les contrôles automatiques ne prouvent pas à eux seuls la pertinence des distracteurs, la cohérence pédagogique ou l’absence de toute invention.',
    '- Les réponses JSON brutes et les images effectivement envoyées sont conservées pour la revue humaine.',
    '- Les erreurs et timeouts sont conservés dans `results.json` et `results.csv`.',
    ''
  );
  return lines.join('\n');
}

function percentChange(reference, candidate) {
  if (typeof reference !== 'number' || typeof candidate !== 'number' || reference === 0) return null;
  return (candidate - reference) / reference * 100;
}

export function renderCsv(records) {
  const header = ['callIndex', 'pass', 'caseId', 'profile', 'dryRun', 'httpStatus', 'latencyMs', 'providerLatencyMs', 'inputTokens', 'outputTokens', 'totalTokens', 'automatedPass', 'validQuestionCount', 'errorCode', 'requestId'];
  const rows = records.map(record => [
    record.callIndex,
    record.pass,
    record.caseId,
    record.profile,
    record.dryRun,
    record.httpStatus ?? '',
    record.latencyMs ?? '',
    record.providerLatencyMs ?? '',
    record.usage?.inputTokens ?? '',
    record.usage?.outputTokens ?? '',
    record.usage?.totalTokens ?? '',
    record.quality?.automatedPass ?? false,
    record.quality?.validQuestionCount ?? 0,
    record.error?.code ?? '',
    record.requestId ?? ''
  ]);
  return [header, ...rows].map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\n') + '\n';
}

function filesBelow(directory, root = directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...filesBelow(absolute, root));
    else if (entry.name !== 'SHA256SUMS') files.push(path.relative(root, absolute));
  }
  return files;
}

export function writeManifest(directory) {
  const lines = filesBelow(directory).sort().map(relative => {
    const digest = createHash('sha256').update(readFileSync(path.join(directory, relative))).digest('hex');
    return `${digest}  ${relative}`;
  });
  writeFileSync(path.join(directory, 'SHA256SUMS'), lines.join('\n') + '\n');
  return lines.length;
}
