import { createHash } from 'node:crypto';
import { readFile, mkdir, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import { arch, platform, release } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtemp } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { executeTests } from './tests/l2.spec.mjs';

const projectRoot = fileURLToPath(new URL('./', import.meta.url));
const repositoryRoot = fileURLToPath(new URL('../../', import.meta.url));
const repositoryPrefix = repositoryRoot.endsWith(sep) ? repositoryRoot : `${repositoryRoot}${sep}`;
const artifactsDirectory = fileURLToPath(new URL('./artifacts/', import.meta.url));
const baseCommit = '80f2ca744c4239aa9dabd8185555ff74ac42b09d';
const branch = 'vibe/m153-l2-indexeddb-653001';

const contentTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.tap', 'text/plain; charset=utf-8']
]);

function contentType(path) {
  const extension = path.slice(path.lastIndexOf('.'));
  return contentTypes.get(extension) ?? 'application/octet-stream';
}

async function startServer() {
  const server = http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://127.0.0.1');
      const pathname = decodeURIComponent(url.pathname);
      const filePath = resolve(repositoryRoot, `.${pathname}`);
      if (filePath !== repositoryRoot && !filePath.startsWith(repositoryPrefix)) {
        response.writeHead(403).end('Forbidden');
        return;
      }
      const body = await readFile(filePath);
      response.writeHead(200, {
        'Content-Type': contentType(filePath),
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff'
      });
      response.end(body);
    } catch (error) {
      response.writeHead(error?.code === 'ENOENT' ? 404 : 400).end('Unavailable');
    }
  });
  await new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  const address = server.address();
  return { server, port: address.port, baseURL: `http://127.0.0.1:${address.port}` };
}

async function writeJson(path, value) {
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

const startedAt = new Date().toISOString();
let httpServer;
let context;
let results = [];
let baseURL;
let browserVersion;
let runnerError;

try {
  const playwrightResolution = fileURLToPath(import.meta.resolve('playwright'));
  const relativeResolution = playwrightResolution.slice(projectRoot.length);
  if (!relativeResolution.startsWith(`node_modules${sep}`)) {
    throw new Error(`Playwright must resolve from the locked local installation: ${playwrightResolution}`);
  }
  const playwrightPackage = JSON.parse(await readFile(join(projectRoot, 'node_modules/playwright/package.json'), 'utf8'));
  if (playwrightPackage.version !== '1.66.1') throw new Error(`Unexpected Playwright version ${playwrightPackage.version}`);
  await mkdir(artifactsDirectory, { recursive: true });
  await rm(join(artifactsDirectory, 'runner-error.json'), { force: true });
  const listener = await startServer();
  httpServer = listener.server;
  baseURL = listener.baseURL;
  const harnessResponse = await fetch(`${baseURL}/prototype-local/m153-l2/harness/browser-api.js`);
  if (!harnessResponse.ok) throw new Error(`Harness HTTP ${harnessResponse.status}`);
  const userDataDir = await mkdtemp(join(tmpdir(), 'm157-chromium-'));
  const executablePath = process.env.CHROMIUM_EXECUTABLE || undefined;

  async function launch() {
    context = await chromium.launchPersistentContext(userDataDir, {
      headless: true,
      executablePath,
      viewport: { width: 1280, height: 720 }
    });
    const page = context.pages()[0] ?? await context.newPage();
    page.setDefaultTimeout(30000);
    await page.goto(`${baseURL}/prototype-local/m153-l2/harness/blank.html`);
    browserVersion = context.browser().version();
    return page;
  }

  let page = await launch();
  const getPage = () => page;
  const newPage = async () => {
    const next = await context.newPage();
    next.setDefaultTimeout(30000);
    await next.goto(`${baseURL}/prototype-local/m153-l2/harness/blank.html`);
    return next;
  };
  const closePage = async (target) => {
    await target.close();
  };
  const restart = async () => {
    await context.close();
    context = null;
    page = await launch();
  };

  results = await executeTests({ getPage, newPage, closePage, restart, baseURL, browserVersion });
  const failed = results.filter((entry) => entry.status === 'failed').length;
  const finishedAt = new Date().toISOString();
  const capabilities = results[0]?.details ?? null;
  const summary = {
    schemaVersion: 1,
    mission: 'M157',
    baseCommit,
    branch,
    proof: 'L2 Chromium réel pour IndexedDB ; serveur simulé L1 ; L3/L4 non réalisés',
    startedAt,
    finishedAt,
    origin: baseURL,
    loopbackOnly: true,
    browserVersion,
    playwrightVersion: playwrightPackage.version,
    playwrightResolvedLocally: true,
    node: process.version,
    platform: { name: platform(), release: release(), arch: arch() },
    capabilities,
    total: results.length,
    passed: results.length - failed,
    failed,
    results
  };
  await writeJson(join(artifactsDirectory, 'l2-results.json'), summary);
  await writeJson(join(artifactsDirectory, 'environment.json'), {
    mission: 'M157',
    baseCommit,
    branch,
    node: process.version,
    playwright: playwrightPackage.version,
    playwrightResolvedLocally: true,
    chromium: browserVersion,
    chromiumExecutableSource: executablePath ? 'CHROMIUM_EXECUTABLE' : 'playwright',
    origin: baseURL,
    loopbackOnly: true,
    platform: summary.platform,
    capabilities,
    startedAt,
    finishedAt
  });
  const tap = [
    'TAP version 13',
    `1..${results.length}`,
    ...results.map((entry) => `${entry.status === 'passed' ? 'ok' : 'not ok'} ${entry.number} - ${entry.name} # ${entry.durationMs}ms`),
    ''
  ].join('\n');
  await writeFile(join(artifactsDirectory, 'l2-results.tap'), tap, 'utf8');
  const hashes = Object.fromEntries(results.map((entry) => [
    `${entry.number}-${entry.name}`,
    createHash('sha256').update(JSON.stringify(entry.details ?? entry.error ?? null)).digest('hex')
  ]));
  await writeJson(join(artifactsDirectory, 'state-hashes.json'), hashes);
  const checksumFiles = ['environment.json', 'l2-results.json', 'l2-results.tap', 'state-hashes.json'];
  const checksums = [];
  for (const name of checksumFiles) {
    const body = await readFile(join(artifactsDirectory, name));
    checksums.push(`${createHash('sha256').update(body).digest('hex')}  ${name}`);
  }
  await writeFile(join(artifactsDirectory, 'SHA256SUMS.txt'), `${checksums.join('\n')}\n`, 'utf8');
  if (failed > 0) throw new Error(`${failed} L2 test(s) failed`);
  console.log(`L2 passed: ${results.length}/${results.length}; Chromium ${browserVersion}; Playwright ${playwrightPackage.version}; origin ${baseURL}`);
} catch (error) {
  runnerError = error;
  await mkdir(artifactsDirectory, { recursive: true });
  await writeJson(join(artifactsDirectory, 'runner-error.json'), {
    mission: 'M157',
    startedAt,
    finishedAt: new Date().toISOString(),
    message: error.message,
    code: error.code ?? 'RUNNER_ERROR',
    stack: error.stack,
    results
  });
  console.error(error);
  process.exitCode = 1;
} finally {
  if (context) await context.close().catch(() => {});
  if (httpServer) await new Promise((resolveClose) => httpServer.close(resolveClose));
  if (runnerError) console.error(`M157 runner failed; artifacts saved in ${artifactsDirectory}`);
}
