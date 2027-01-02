import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createQuizGenerator } from '../../../backend/src/ai.js';
import { aggregateResults, evaluateQuiz, failureQuality } from './quality.mjs';
import { mockRawQuiz, promptForCase } from './protocol.mjs';
import { renderCsv, renderReport, writeManifest } from './report.mjs';

const DIRECTORY = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(DIRECTORY, '../../..');
const REFERENCE_SHA = '99a16cc114b82749b8ae431baf01f40d9df7d790';
const casesDocument = JSON.parse(readFileSync(path.join(DIRECTORY, 'cases.json'), 'utf8'));
const cases = casesDocument.cases;

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function git(...args) {
  return execFileSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
}

function normalizedSanitizer(source) {
  return source
    .replace(/export const MAX_IMAGE_DIMENSION = \d+;/, 'export const MAX_IMAGE_DIMENSION = <PROFILE>;')
    .replace(/export const JPEG_QUALITY = [0-9.]+;/, 'export const JPEG_QUALITY = <PROFILE>;');
}

function protocolIdentity() {
  const headSha = git('rev-parse', 'HEAD').trim();
  if (process.env.GITHUB_SHA && process.env.GITHUB_SHA !== headSha) {
    throw new Error(`HEAD ${headSha} does not match GITHUB_SHA ${process.env.GITHUB_SHA}`);
  }
  const referenceSource = git('show', `${REFERENCE_SHA}:runtime-app/public/shared/image-sanitizer.js`);
  const candidateSource = readFileSync(path.join(REPO_ROOT, 'runtime-app/public/shared/image-sanitizer.js'), 'utf8');
  if (!referenceSource.includes('export const MAX_IMAGE_DIMENSION = 1600;') || !referenceSource.includes('export const JPEG_QUALITY = 0.85;')) {
    throw new Error('Reference compressor is not 1600 px / 0.85');
  }
  if (!candidateSource.includes('export const MAX_IMAGE_DIMENSION = 1280;') || !candidateSource.includes('export const JPEG_QUALITY = 0.82;')) {
    throw new Error('Candidate compressor is not 1280 px / 0.82');
  }
  if (normalizedSanitizer(referenceSource) !== normalizedSanitizer(candidateSource)) {
    throw new Error('Compressor code differs outside the two authorized profile constants');
  }
  const referenceAdapter = git('show', `${REFERENCE_SHA}:backend/src/ai.js`);
  const candidateAdapter = readFileSync(path.join(REPO_ROOT, 'backend/src/ai.js'), 'utf8');
  if (referenceAdapter !== candidateAdapter) throw new Error('Backend adapter changed between reference and candidate');
  return {
    headSha,
    referenceSha: REFERENCE_SHA,
    referenceCompressorSha256: sha256(referenceSource),
    candidateCompressorSha256: sha256(candidateSource),
    backendAdapterSha256: sha256(candidateAdapter),
    referenceSource,
    candidateSource
  };
}

function moduleUrl(source) {
  return `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
}

async function compressCorpus({ corpusDirectory, artifactDirectory, identity }) {
  const browser = await chromium.launch({ headless: true });
  const originalManifest = JSON.parse(readFileSync(path.join(corpusDirectory, 'originals.json'), 'utf8'));
  const compression = {};
  const payloads = {};
  try {
    const page = await browser.newPage();
    const referenceModule = moduleUrl(identity.referenceSource);
    const candidateModule = moduleUrl(identity.candidateSource);
    for (const caseDefinition of cases) {
      const files = caseDefinition.files ?? [caseDefinition.file];
      const inputs = files.map(file => ({
        file,
        base64: readFileSync(path.join(corpusDirectory, file)).toString('base64')
      }));
      const result = await page.evaluate(async ({ inputs, referenceModule, candidateModule }) => {
        const reference = await import(referenceModule);
        const candidate = await import(candidateModule);
        const modules = { A: reference, B: candidate };
        const output = { A: [], B: [] };
        const dataUrl = blob => new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        });
        for (const input of inputs) {
          const bytes = Uint8Array.from(atob(input.base64), character => character.charCodeAt(0));
          const file = new File([bytes], input.file, { type: 'image/png' });
          for (const profile of ['A', 'B']) {
            const sanitized = await modules[profile].sanitizeImage(file);
            const bitmap = await createImageBitmap(sanitized);
            const dimensions = { width: bitmap.width, height: bitmap.height };
            bitmap.close();
            output[profile].push({
              file: input.file,
              width: dimensions.width,
              height: dimensions.height,
              bytes: sanitized.size,
              type: sanitized.type,
              dataUrl: await dataUrl(sanitized)
            });
          }
        }
        return output;
      }, { inputs, referenceModule, candidateModule });
      compression[caseDefinition.id] = { original: [], A: { images: [] }, B: { images: [] } };
      payloads[caseDefinition.id] = { A: [], B: [] };
      for (const file of files) {
        const originalPath = path.join(corpusDirectory, file);
        const originalBytes = readFileSync(originalPath);
        const relativeOriginal = path.join('images', caseDefinition.id, 'original', file);
        const absoluteOriginal = path.join(artifactDirectory, relativeOriginal);
        mkdirSync(path.dirname(absoluteOriginal), { recursive: true });
        copyFileSync(originalPath, absoluteOriginal);
        const originalIdentity = originalManifest.find(item => item.caseId === caseDefinition.id && item.file === file);
        if (!originalIdentity || originalIdentity.sha256 !== sha256(originalBytes)) throw new Error(`Original identity mismatch: ${file}`);
        compression[caseDefinition.id].original.push({
          file,
          width: originalIdentity.width,
          height: originalIdentity.height,
          bytes: originalBytes.length,
          sha256: originalIdentity.sha256,
          path: relativeOriginal
        });
      }
      for (const profile of ['A', 'B']) {
        for (const image of result[profile]) {
          const base64 = image.dataUrl.split(',')[1];
          const bytes = Buffer.from(base64, 'base64');
          const relativePath = path.join('images', caseDefinition.id, profile, image.file.replace(/\.png$/, '.jpg'));
          const absolutePath = path.join(artifactDirectory, relativePath);
          mkdirSync(path.dirname(absolutePath), { recursive: true });
          writeFileSync(absolutePath, bytes);
          compression[caseDefinition.id][profile].images.push({
            file: image.file.replace(/\.png$/, '.jpg'),
            width: image.width,
            height: image.height,
            bytes: image.bytes,
            type: image.type,
            sha256: sha256(bytes),
            path: relativePath
          });
          payloads[caseDefinition.id][profile].push(image.dataUrl);
        }
        compression[caseDefinition.id][profile].moduleSha256 = profile === 'A'
          ? identity.referenceCompressorSha256
          : identity.candidateCompressorSha256;
        compression[caseDefinition.id][profile].maxDimension = profile === 'A' ? 1600 : 1280;
        compression[caseDefinition.id][profile].jpegQuality = profile === 'A' ? 0.85 : 0.82;
      }
    }
  } finally {
    await browser.close();
  }
  return { compression, payloads };
}

function requestMetadata(options) {
  const body = JSON.parse(options.body);
  const textContent = body.messages.map(message => ({
    role: message.role,
    content: typeof message.content === 'string'
      ? message.content
      : message.content.filter(part => part.type === 'text').map(part => part.text).join('\n')
  }));
  const userContent = body.messages[1]?.content;
  const imageCount = Array.isArray(userContent)
    ? userContent.filter(part => part.type === 'image_url').length
    : 0;
  return {
    model: body.model,
    temperature: body.temperature,
    responseFormat: body.response_format,
    promptSha256: sha256(JSON.stringify(textContent)),
    imageCount
  };
}

function usageFrom(rawResponse, quiz) {
  const raw = rawResponse?.usage ?? {};
  const inputTokens = raw.prompt_tokens ?? raw.input_tokens ?? quiz?.usage?.inputTokens ?? null;
  const outputTokens = raw.completion_tokens ?? raw.output_tokens ?? quiz?.usage?.outputTokens ?? null;
  const totalTokens = raw.total_tokens ?? (Number.isInteger(inputTokens) && Number.isInteger(outputTokens) ? inputTokens + outputTokens : null);
  return { inputTokens, outputTokens, totalTokens, raw: rawResponse?.usage ?? null };
}

function safeError(error, apiKey) {
  let message = String(error?.message ?? error ?? 'unknown error');
  if (apiKey) message = message.split(apiKey).join('<redacted>');
  return { code: String(error?.code ?? error?.name ?? 'UNKNOWN'), message };
}

async function executeCall({ caseDefinition, profile, pass, callIndex, images, dryRun, apiKey }) {
  const capture = { httpStatus: null, requestId: null, providerLatencyMs: null, rawResponse: null, rawQuiz: null, request: null };
  const fetchImpl = async (url, options) => {
    const started = Date.now();
    let response;
    if (dryRun) {
      const rawResponse = {
        id: `dry-run-${callIndex}`,
        model: 'mistral-small-2603',
        choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(mockRawQuiz(caseDefinition)) } }],
        usage: { prompt_tokens: 1000 + images.length * 100, completion_tokens: 500, total_tokens: 1500 + images.length * 100 }
      };
      response = new Response(JSON.stringify(rawResponse), {
        status: 200,
        headers: { 'content-type': 'application/json', 'x-request-id': `dry-run-${callIndex}` }
      });
    } else {
      response = await fetch(url, options);
    }
    capture.httpStatus = response.status;
    capture.requestId = response.headers.get('x-request-id');
    capture.providerLatencyMs = Date.now() - started;
    capture.request = requestMetadata(options);
    if (response.ok) {
      try {
        capture.rawResponse = await response.clone().json();
        const content = capture.rawResponse?.choices?.[0]?.message?.content;
        if (typeof content === 'string') capture.rawQuiz = JSON.parse(content);
      } catch {
        capture.rawResponse = null;
        capture.rawQuiz = null;
      }
    }
    return response;
  };
  const generate = createQuizGenerator({
    provider: 'mistral',
    apiKey: dryRun ? 'dry-run-key-123456' : apiKey,
    model: 'mistral-small-2603',
    fetchImpl,
    timeoutMs: 60000
  });
  const startedAt = new Date();
  const started = Date.now();
  let quiz = null;
  let error = null;
  try {
    quiz = await generate({ prompt: promptForCase(caseDefinition), images });
  } catch (caught) {
    error = safeError(caught, dryRun ? null : apiKey);
  }
  const latencyMs = Date.now() - started;
  const quality = quiz && capture.rawQuiz
    ? evaluateQuiz(caseDefinition, quiz, capture.rawQuiz)
    : failureQuality(error?.code ?? 'INVALID_RAW_RESPONSE');
  const record = {
    callIndex,
    pass,
    caseId: caseDefinition.id,
    profile,
    dryRun,
    startedAt: startedAt.toISOString(),
    finishedAt: new Date().toISOString(),
    latencyMs,
    providerLatencyMs: capture.providerLatencyMs,
    httpStatus: capture.httpStatus,
    requestId: capture.requestId,
    request: capture.request,
    prompt: promptForCase(caseDefinition),
    usage: usageFrom(capture.rawResponse, quiz),
    quality,
    quiz,
    rawQuiz: capture.rawQuiz,
    error
  };
  return { record, rawResponse: capture.rawResponse, stop: !dryRun && [401, 402, 403, 429].includes(capture.httpStatus) };
}

function writeReviewInput(directory, records) {
  const lines = ['# Revue pédagogique manuelle non indépendante — entrée', ''];
  for (const record of records.filter(item => !item.dryRun)) {
    lines.push(`## Appel ${record.callIndex} — ${record.caseId} — passage ${record.pass} — profil ${record.profile}`, '');
    lines.push(`Statut automatique : ${record.quality.status}; HTTP ${record.httpStatus ?? 'n/a'}; erreur : ${record.error?.code ?? 'aucune'}.`, '');
    const questions = record.rawQuiz?.questions ?? [];
    for (const [index, question] of questions.entries()) {
      const normalized = record.quiz?.questions?.[index];
      lines.push(
        `### ${question.sourceId ?? `question ${index + 1}`}`,
        '',
        `- Q : ${question.q}`,
        `- Choix : ${JSON.stringify(question.choices)}`,
        `- Bonne réponse normalisée : ${JSON.stringify(normalized?.choices?.[normalized?.answer])}`,
        `- Explication : ${question.why}`,
        `- Astuce : ${question.tip}`,
        `- Contrôles : ${JSON.stringify(record.quality.details?.[index] ?? {})}`,
        ''
      );
    }
  }
  writeFileSync(path.join(directory, 'review-input.md'), lines.join('\n'));
}

export async function main() {
  const dryRun = process.env.M198X_DRY_RUN === '1';
  const apiKey = process.env.MISTRAL_API_KEY ?? '';
  if (!dryRun && process.env.M198X_ALLOW_REAL_GENERATION !== '1') throw new Error('Real generation requires explicit M198X_ALLOW_REAL_GENERATION=1');
  if (!dryRun && !apiKey) throw new Error('MISTRAL_API_KEY is unavailable');
  const passes = Number(process.env.M198X_PASSES ?? 2);
  const maxCalls = Number(process.env.M198X_MAX_CALLS ?? 36);
  const expectedCalls = passes * cases.length * 2;
  if (!Number.isInteger(passes) || passes < 1 || maxCalls !== expectedCalls) {
    throw new Error(`Call budget mismatch: passes=${passes}, maxCalls=${maxCalls}, expected=${expectedCalls}`);
  }
  const artifactDirectory = process.env.M198X_ARTIFACT_DIR ?? '/tmp/m198x-artifacts';
  const corpusDirectory = process.env.M198X_CORPUS_DIR ?? '/tmp/m198x-corpus';
  mkdirSync(artifactDirectory, { recursive: true });
  mkdirSync(corpusDirectory, { recursive: true });
  const identity = protocolIdentity();
  writeFileSync(path.join(artifactDirectory, 'protocol.json'), JSON.stringify({
    dryRun,
    headSha: identity.headSha,
    referenceSha: identity.referenceSha,
    referenceCompressorSha256: identity.referenceCompressorSha256,
    candidateCompressorSha256: identity.candidateCompressorSha256,
    backendAdapterSha256: identity.backendAdapterSha256,
    model: 'mistral-small-2603',
    endpoint: 'https://api.eu.mistral.ai/v1/chat/completions',
    temperature: 0.2,
    timeoutMs: 60000,
    passes,
    expectedCalls,
    profiles: { A: { maxDimension: 1600, jpegQuality: 0.85 }, B: { maxDimension: 1280, jpegQuality: 0.82 } }
  }, null, 2) + '\n');
  execFileSync('python3', [path.join(DIRECTORY, 'generate_corpus.py'), path.join(DIRECTORY, 'cases.json'), corpusDirectory], { stdio: 'inherit' });
  const { compression, payloads } = await compressCorpus({ corpusDirectory, artifactDirectory, identity });
  writeFileSync(path.join(artifactDirectory, 'compression.json'), JSON.stringify(compression, null, 2) + '\n');
  const records = [];
  let stopReason = null;
  let callIndex = 0;
  outer: for (let pass = 1; pass <= passes; pass++) {
    const profiles = pass % 2 === 1 ? ['A', 'B'] : ['B', 'A'];
    for (const caseDefinition of cases) {
      for (const profile of profiles) {
        if (callIndex >= maxCalls) throw new Error('Authorized call budget exhausted');
        callIndex += 1;
        const { record, rawResponse, stop } = await executeCall({
          caseDefinition,
          profile,
          pass,
          callIndex,
          images: payloads[caseDefinition.id][profile],
          dryRun,
          apiKey
        });
        records.push(record);
        const rawDirectory = path.join(artifactDirectory, 'raw');
        mkdirSync(rawDirectory, { recursive: true });
        writeFileSync(path.join(rawDirectory, `pass-${pass}-${caseDefinition.id}-${profile}.json`), JSON.stringify({
          dryRun,
          callIndex,
          requestId: record.requestId,
          httpStatus: record.httpStatus,
          usage: record.usage,
          rawResponse,
          error: record.error
        }, null, 2) + '\n');
        console.log(JSON.stringify({
          callIndex,
          pass,
          caseId: caseDefinition.id,
          profile,
          dryRun,
          httpStatus: record.httpStatus,
          latencyMs: record.latencyMs,
          inputTokens: record.usage.inputTokens,
          outputTokens: record.usage.outputTokens,
          totalTokens: record.usage.totalTokens,
          automatedPass: record.quality.automatedPass,
          errorCode: record.error?.code ?? null
        }));
        if (stop) {
          stopReason = `HTTP ${record.httpStatus}`;
          break outer;
        }
        if (!dryRun) await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
  }
  const summary = aggregateResults(cases, compression, records);
  summary.run = {
    dryRun,
    headSha: identity.headSha,
    referenceSha: identity.referenceSha,
    expectedCalls,
    attemptedCalls: callIndex,
    realCallCount: records.filter(record => !record.dryRun).length,
    completed: callIndex === expectedCalls && !stopReason,
    stopReason
  };
  if (dryRun) summary.overall.manualReviewStatus = 'NOT_APPLICABLE_MOCKED';
  const differences = [];
  for (let pass = 1; pass <= passes; pass++) {
    for (const caseDefinition of cases) {
      const selected = records.filter(record => record.pass === pass && record.caseId === caseDefinition.id);
      const left = selected.find(record => record.profile === 'A');
      const right = selected.find(record => record.profile === 'B');
      differences.push({
        pass,
        caseId: caseDefinition.id,
        contentIdentical: Boolean(left?.rawQuiz && right?.rawQuiz && JSON.stringify(left.rawQuiz) === JSON.stringify(right.rawQuiz)),
        A: left?.rawQuiz ?? null,
        B: right?.rawQuiz ?? null
      });
    }
  }
  writeFileSync(path.join(artifactDirectory, 'results.json'), JSON.stringify({ summary, compression, records }, null, 2) + '\n');
  writeFileSync(path.join(artifactDirectory, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
  writeFileSync(path.join(artifactDirectory, 'differences.json'), JSON.stringify(differences, null, 2) + '\n');
  writeFileSync(path.join(artifactDirectory, 'results.csv'), renderCsv(records));
  writeFileSync(path.join(artifactDirectory, 'report-auto.md'), renderReport({
    dryRun,
    headSha: identity.headSha,
    referenceSha: identity.referenceSha,
    cases,
    compression,
    records,
    summary
  }));
  writeReviewInput(artifactDirectory, records);
  const manifestEntries = writeManifest(artifactDirectory);
  const automatedFailures = records.filter(record => !record.quality.automatedPass).length;
  console.log(JSON.stringify({ result: summary.run, automatedFailures, manifestEntries, artifactDirectory }));
  if (callIndex !== expectedCalls || stopReason || automatedFailures) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    const apiKey = process.env.MISTRAL_API_KEY ?? '';
    console.error(JSON.stringify({ fatal: safeError(error, apiKey) }));
    process.exitCode = 1;
  });
}
