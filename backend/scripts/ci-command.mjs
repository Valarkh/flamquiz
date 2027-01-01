import { spawn } from 'node:child_process';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ciContext, sanitizeText, sha256 } from './ci-log-sanitizer.mjs';

export function parseTapSummary(text) {
  const values = {};
  for (const name of ['tests', 'pass', 'fail', 'skipped']) {
    const matches = [...String(text).matchAll(new RegExp(`# ${name} (\\d+)`, 'g'))];
    if (matches.length > 0) values[name] = Number(matches.at(-1)[1]);
  }
  return values;
}

function ensureParent(file) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
}

function writePrivate(file, content) {
  ensureParent(file);
  writeFileSync(file, content, { mode: 0o600 });
  chmodSync(file, 0o600);
}

function parseArgs(args) {
  const options = { raw: null, safe: null, metadata: null, command: [] };
  let index = 0;
  while (index < args.length) {
    const argument = args[index];
    if (argument === '--') {
      options.command = args.slice(index + 1);
      break;
    }
    if (['--raw', '--safe', '--metadata'].includes(argument)) {
      options[argument.slice(2)] = args[index + 1] || null;
      index += 2;
      continue;
    }
    throw new Error(`Unknown argument: ${argument}`);
  }
  if (!options.raw || !options.safe || options.command.length === 0) {
    throw new Error('Usage: ci-command.mjs --raw <file> --safe <file> [--metadata <file>] -- <command> [args...]');
  }
  if (resolve(options.raw) === resolve(options.safe)) throw new Error('Raw and safe outputs must differ');
  if (options.metadata && [options.raw, options.safe].some(file => resolve(file) === resolve(options.metadata))) {
    throw new Error('Metadata, raw and safe outputs must differ');
  }
  return options;
}

export async function runCommand(options, env = process.env) {
  const raw = resolve(options.raw);
  const safe = resolve(options.safe);
  const chunks = [];
  const child = spawn(options.command[0], options.command.slice(1), {
    cwd: options.cwd || process.cwd(),
    env,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stdout.on('data', chunk => chunks.push(chunk));
  child.stderr.on('data', chunk => chunks.push(chunk));
  const result = await new Promise(resolvePromise => {
    child.once('error', error => resolvePromise({ error }));
    child.once('close', (code, signal) => resolvePromise({ code, signal }));
  });
  const rawContent = Buffer.concat(chunks);
  writePrivate(raw, rawContent);
  const sanitized = sanitizeText(rawContent.toString('utf8'));
  writePrivate(safe, sanitized);
  process.stdout.write(sanitized);
  const exitCode = result.error ? 1 : result.code ?? 1;
  if (options.metadata) {
    const metadata = {
      version: 1,
      sanitized: true,
      exitCode,
      signal: result.signal || null,
      spawnError: result.error ? result.error.code || 'SPAWN_ERROR' : null,
      ci: ciContext(env),
      tap: parseTapSummary(sanitized),
      output: {
        file: basename(safe),
        bytes: Buffer.byteLength(sanitized),
        sha256: sha256(sanitized)
      }
    };
    writePrivate(resolve(options.metadata), JSON.stringify(metadata, null, 2) + '\n');
  }
  return exitCode;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const exitCode = await runCommand(options);
  process.exitCode = exitCode;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    process.stderr.write(`CI command failed safely: ${error.message}\n`);
    process.exitCode = 2;
  });
}
