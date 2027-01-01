import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCommand } from './ci-command.mjs';

function ensureParent(file) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
}

function writePrivate(file, content) {
  ensureParent(file);
  writeFileSync(file, content, { mode: 0o600 });
  chmodSync(file, 0o600);
}

export function parseEnv(text) {
  const values = new Map();
  for (const line of String(text).split(/\r?\n/)) {
    if (!line.trim()) continue;
    const match = /^([A-Z_][A-Z0-9_]*)=(.*)$/.exec(line);
    if (!match) continue;
    let value = match[2];
    const quote = value[0];
    if (quote === '"' || quote === "'") {
      if (value.length < 2 || !value.endsWith(quote)) {
        throw new Error(`Unterminated quoted value for ${match[1]}`);
      }
      value = value.slice(1, -1);
    }
    if (value.includes('\0')) throw new Error(`Invalid NUL value for ${match[1]}`);
    values.set(match[1], value);
  }
  return values;
}

function first(values, names) {
  for (const name of names) {
    const value = values.get(name);
    if (value !== undefined && value !== '') return value;
  }
  return undefined;
}

function assign(values, target, names, fallback) {
  const value = first(values, names) ?? fallback;
  if (value !== undefined) values.set(target, value);
}

function assertLoopback(values, name) {
  if (!values.has(name)) return;
  let parsed;
  try {
    parsed = new URL(values.get(name));
  } catch {
    throw new Error(`${name} is not a valid URL`);
  }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, '');
  if (!['http:', 'https:', 'postgres:', 'postgresql:'].includes(parsed.protocol) || !['127.0.0.1', 'localhost', '::1'].includes(hostname)) {
    throw new Error(`${name} must target a loopback address`);
  }
}

export function resolveEnvironment(input) {
  const values = new Map(input);
  assign(values, 'SUPABASE_URL', ['SUPABASE_URL', 'API_URL']);
  assign(values, 'DATABASE_URL', ['DATABASE_URL', 'DB_URL']);
  assign(values, 'SUPABASE_SERVICE_ROLE_KEY', ['SUPABASE_SERVICE_ROLE_KEY', 'SERVICE_ROLE_KEY', 'SECRET_KEY']);
  assign(values, 'SUPABASE_PUBLISHABLE_KEY', ['SUPABASE_PUBLISHABLE_KEY', 'PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY', 'ANON_KEY']);
  assign(values, 'SUPABASE_ANON_KEY', ['SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'PUBLISHABLE_KEY', 'ANON_KEY']);
  assign(values, 'MAILPIT_URL', ['MAILPIT_URL'], 'http://127.0.0.1:54324');
  assign(values, 'API_BASE_URL', ['API_BASE_URL'], 'http://127.0.0.1:43229');
  assign(values, 'APP_ORIGIN', ['APP_ORIGIN'], 'http://127.0.0.1:4173');
  for (const name of ['SUPABASE_URL', 'DATABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY']) {
    if (!values.get(name)) throw new Error(`${name} could not be resolved from local Supabase status`);
  }
  for (const name of ['SUPABASE_URL', 'DATABASE_URL', 'MAILPIT_URL', 'API_BASE_URL', 'APP_ORIGIN']) {
    assertLoopback(values, name);
  }
  return values;
}

export function shellQuote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

export function serializeEnvironment(values) {
  return [...values.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([name, value]) => `${name}=${shellQuote(value)}`)
    .join('\n') + '\n';
}

function parseArgs(args) {
  const options = { raw: null, safe: null, env: null, metadata: null, command: [] };
  let index = 0;
  while (index < args.length) {
    const argument = args[index];
    if (argument === '--') {
      options.command = args.slice(index + 1);
      break;
    }
    if (['--raw', '--safe', '--env', '--metadata'].includes(argument)) {
      options[argument.slice(2)] = args[index + 1] || null;
      index += 2;
      continue;
    }
    throw new Error(`Unknown argument: ${argument}`);
  }
  if (!options.raw || !options.safe || !options.env || !options.metadata || options.command.length === 0) {
    throw new Error('Usage: ci-supabase-env.mjs --raw <file> --safe <file> --env <file> --metadata <file> -- <command> [args...]');
  }
  const files = [options.raw, options.safe, options.env, options.metadata].map(file => resolve(file));
  if (new Set(files).size !== files.length) throw new Error('Raw, safe, environment and metadata files must differ');
  const artifactDirectory = resolve(dirname(options.safe));
  for (const file of [options.raw, options.env]) {
    if (resolve(file).startsWith(artifactDirectory + sep)) {
      throw new Error('Raw and environment files must be outside the artifact directory');
    }
  }
  return options;
}

export async function captureSupabaseEnvironment(options, env = process.env) {
  const exitCode = await runCommand({
    raw: options.raw,
    safe: options.safe,
    metadata: options.metadata,
    command: options.command,
    cwd: options.cwd
  }, env);
  try {
    if (exitCode !== 0) return exitCode;
    const values = resolveEnvironment(parseEnv(readFileSync(resolve(options.raw), 'utf8')));
    writePrivate(resolve(options.env), serializeEnvironment(values));
    const metadata = JSON.parse(readFileSync(resolve(options.metadata), 'utf8'));
    const names = [...values.keys()].sort();
    metadata.environment = { variables: names };
    writePrivate(resolve(options.metadata), JSON.stringify(metadata, null, 2) + '\n');
    process.stdout.write(`Local Supabase variable names (values withheld): ${names.join(' ')}\n`);
    return 0;
  } catch (error) {
    process.stderr.write(`CI Supabase environment failed safely: ${error.message}\n`);
    return 2;
  } finally {
    rmSync(resolve(options.raw), { force: true });
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  process.exitCode = await captureSupabaseEnvironment(options);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    process.stderr.write(`CI Supabase environment failed safely: ${error.message}\n`);
    process.exitCode = 2;
  });
}
