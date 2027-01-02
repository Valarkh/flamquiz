import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function photoArtifactDir() {
  return process.env.E2E_ARTIFACT_DIR || '/tmp/p9r2-artifacts';
}

export function watchTransmissions(page) {
  const transmissions = [];
  page.on('request', request => {
    if (!['POST', 'PUT', 'PATCH'].includes(request.method())) return;
    const body = request.postDataBuffer();
    if (body) transmissions.push({ url: request.url(), body });
  });
  return transmissions;
}

export async function savePhotoEvidence(page, name, facts = {}) {
  const directory = photoArtifactDir();
  mkdirSync(directory, { recursive: true });
  const screenshot = join(directory, `${name}.png`);
  await page.screenshot({ path: screenshot, fullPage: true });
  const payload = {
    name,
    headSha: process.env.CI_HEAD_SHA || process.env.GITHUB_SHA || null,
    runId: process.env.GITHUB_RUN_ID || null,
    runAttempt: process.env.GITHUB_RUN_ATTEMPT || null,
    capturedAt: new Date().toISOString(),
    facts,
    screenshot: `${name}.png`
  };
  const json = join(directory, `${name}.json`);
  writeFileSync(json, JSON.stringify(payload, null, 2) + '\n', { mode: 0o600 });
  return { screenshot, json };
}
