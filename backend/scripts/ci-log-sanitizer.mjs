import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SENSITIVE_PARTS = new Set([
  'KEY', 'KEYS', 'TOKEN', 'TOKENS', 'SECRET', 'SECRETS', 'PASSWORD', 'PASSWD',
  'PASS', 'CREDENTIAL', 'CREDENTIALS', 'PRIVATE', 'AUTH', 'ANON', 'PUBLISHABLE'
]);
const TEXT_EXTENSIONS = new Set([
  '.tap', '.log', '.txt', '.json', '.ndjson', '.xml', '.html', '.htm', '.md',
  '.yaml', '.yml', '.js', '.mjs', '.css', '.csv'
]);
const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const NAME_PATTERN = '[A-Za-z0-9]+(?:[_-][A-Za-z0-9]+)*';

export function ciContext(env = process.env) {
  const githubSha = env.GITHUB_SHA || null;
  return {
    headSha: env.CI_HEAD_SHA || githubSha,
    mergeSha: env.CI_MERGE_SHA || (env.CI_HEAD_SHA ? githubSha : null),
    workflow: env.GITHUB_WORKFLOW || null,
    runId: env.GITHUB_RUN_ID || null,
    runAttempt: env.GITHUB_RUN_ATTEMPT || null,
    eventName: env.GITHUB_EVENT_NAME || null,
    ref: env.GITHUB_REF || null
  };
}

export function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

export function isSensitiveName(value) {
  const normalized = String(value).trim().replace(/-/g, '_').toUpperCase();
  const parts = normalized.split('_').filter(Boolean);
  if (parts.some(part => SENSITIVE_PARTS.has(part))) return true;
  if (/(?:^|_)(?:SERVICE_ROLE|DB_URL|DATABASE_URL)(?:_|$)/.test(normalized)) return true;
  const compact = normalized.replace(/_/g, '');
  return /^(?:APIKEY|XAPIKEY|ANONKEY|SERVICEROLEKEY|PRIVATEKEY|ACCESSTOKEN|REFRESHTOKEN|SECRETKEY)$/.test(compact);
}

function redactKnown(value) {
  let output = String(value);
  output = output.replace(/-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/g, '<PRIVATE_KEY_REDACTED>');
  output = output.replace(/sb_(?:secret|publishable)_[A-Za-z0-9_-]+/gi, '<SUPABASE_KEY_REDACTED>');
  output = output.replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '<JWT_REDACTED>');
  output = output.replace(/(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g, '<GITHUB_TOKEN_REDACTED>');
  output = output.replace(/AIza[0-9A-Za-z_-]{20,}/g, '<GOOGLE_KEY_REDACTED>');
  output = output.replace(/\b(?:sk|pk)_(?:live|test)_[A-Za-z0-9_-]+/g, '<STRIPE_KEY_REDACTED>');
  output = output.replace(/\bsk-[A-Za-z0-9_-]{8,}/g, '<API_KEY_REDACTED>');
  output = output.replace(/\bxox[baprs]-[A-Za-z0-9-]+/g, '<SLACK_TOKEN_REDACTED>');
  output = output.replace(/postgres(?:ql)?:\/\/[^\s"'<>]+/gi, '<DATABASE_URL_REDACTED>');
  output = output.replace(/(\b[a-z][a-z0-9+.-]*:\/\/)[^/\s:@]+:[^\s@]+@/gi, '$1<redacted>@');
  output = output.replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer <redacted>');
  output = output.replace(/\bBasic\s+[A-Za-z0-9+/=_-]+/gi, 'Basic <redacted>');
  output = output.replace(/((?:Set-Cookie|Cookie)\s*:\s*)[^\r\n]+/gi, '$1<redacted>');
  return output;
}

function parseJson(text) {
  const trimmed = text.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return undefined;
  try {
    return JSON.parse(trimmed);
  } catch {
    return undefined;
  }
}

function sanitizeJson(value) {
  if (Array.isArray(value)) return value.map(item => sanitizeJson(item));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [
      key,
      isSensitiveName(key) && !(key.toLowerCase() === 'pass' && typeof item === 'number') ? '<redacted>' : sanitizeJson(item)
    ]));
  }
  if (typeof value === 'string') return redactLine(value);
  return value;
}

function redactTable(line) {
  return line.replace(/^(\s*[│|]\s*)([^│|]+?)(\s*[│|]\s*)([^│|]+?)(\s*[│|].*)$/, (match, prefix, label, separator, value, suffix) => {
    const serviceStatus = label.trim().toLowerCase() === 'auth' && /^\s*(?:running|healthy|stopped|starting|ready|disabled|enabled)\b/i.test(value);
    if (!isSensitiveName(label) || serviceStatus) return match;
    return `${prefix}${label}${separator}<redacted>${suffix}`;
  });
}

function redactFields(line) {
  let output = line;
  output = output.replace(new RegExp(`(^|[\\s,{])(["']?)(${NAME_PATTERN})\\2\\s*:\\s*"((?:\\\\.|[^"\\\\])*)"`, 'g'), (match, prefix, quote, name) => {
    return isSensitiveName(name) ? `${prefix}${quote}${name}${quote}: "<redacted>"` : match;
  });
  output = output.replace(new RegExp(`(^|[\\s,{])(["']?)(${NAME_PATTERN})\\2\\s*:\\s*'((?:\\\\.|[^'\\\\])*)'`, 'g'), (match, prefix, quote, name) => {
    return isSensitiveName(name) ? `${prefix}${quote}${name}${quote}: '<redacted>'` : match;
  });
  output = output.replace(new RegExp(`(^|[\\s,{])(["']?)(${NAME_PATTERN})\\2\\s*:\\s*([^,\\s}]+)`, 'g'), (match, prefix, quote, name) => {
    return isSensitiveName(name) ? `${prefix}${quote}${name}${quote}: "<redacted>"` : match;
  });
  output = output.replace(new RegExp(`(^|[\\s,])(["']?)(${NAME_PATTERN})\\2\\s*=\\s*"((?:\\\\.|[^"\\\\])*)"`, 'g'), (match, prefix, quote, name) => {
    return isSensitiveName(name) ? `${prefix}${quote}${name}${quote}="<redacted>"` : match;
  });
  output = output.replace(new RegExp(`(^|[\\s,])(["']?)(${NAME_PATTERN})\\2\\s*=\\s*'((?:\\\\.|[^'\\\\])*)'`, 'g'), (match, prefix, quote, name) => {
    return isSensitiveName(name) ? `${prefix}${quote}${name}${quote}='<redacted>'` : match;
  });
  output = output.replace(new RegExp(`(^|[\\s,])(${NAME_PATTERN})\\s*=\\s*([^\\s,;"']+)`, 'g'), (match, prefix, name) => {
    return isSensitiveName(name) ? `${prefix}${name}=<redacted>` : match;
  });
  return output;
}

function redactLine(line) {
  const json = parseJson(line);
  if (json !== undefined) return JSON.stringify(sanitizeJson(json));
  return redactKnown(redactFields(redactTable(line)));
}

function findUnescapedQuote(value, quote) {
  for (let index = 0; index < value.length; index += 1) {
    if (value[index] !== quote) continue;
    let backslashes = 0;
    for (let cursor = index - 1; cursor >= 0 && value[cursor] === '\\'; cursor -= 1) backslashes += 1;
    if (backslashes % 2 === 0) return index;
  }
  return -1;
}

function multilineStart(line) {
  const quoted = new RegExp(`(^|[\\s,{])(["']?)(${NAME_PATTERN})\\2\\s*([=:])\\s*(["'])(.*)$`, 'g');
  for (const match of line.matchAll(quoted)) {
    if (!isSensitiveName(match[3])) continue;
    const value = match[6];
    if (findUnescapedQuote(value, match[5]) !== -1) continue;
    const valueOffset = match.index + match[0].length - value.length;
    return { kind: 'quoted', quote: match[5], prefix: line.slice(0, valueOffset) };
  }
  const continuation = new RegExp(`(^|[\\s,])(${NAME_PATTERN})(\\s*=\\s*)(.*\\\\)$`).exec(line);
  if (continuation && isSensitiveName(continuation[2])) {
    return {
      kind: 'continuation',
      prefix: line.slice(0, continuation.index) + continuation[1] + continuation[2] + continuation[3]
    };
  }
  return null;
}

export function sanitizeText(input) {
  const text = String(input);
  const json = parseJson(text);
  if (json !== undefined) {
    const trailingNewline = text.endsWith('\n') ? '\n' : '';
    return JSON.stringify(sanitizeJson(json), null, 2) + trailingNewline;
  }
  const withoutPrivateKeys = text.replace(/-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/g, '<PRIVATE_KEY_REDACTED>');
  const output = [];
  let state = null;
  for (const line of withoutPrivateKeys.split(/\r?\n/)) {
    if (state?.kind === 'quoted') {
      const closing = findUnescapedQuote(line, state.quote);
      if (closing === -1) continue;
      output.push(redactLine(line.slice(closing + 1)));
      state = null;
      continue;
    }
    if (state?.kind === 'continuation') {
      if (line.endsWith('\\')) continue;
      state = null;
      continue;
    }
    const start = multilineStart(line);
    if (start) {
      output.push(start.prefix + '<redacted>' + (start.kind === 'quoted' ? start.quote : ''));
      state = start;
      continue;
    }
    output.push(redactLine(line));
  }
  return output.join('\n');
}

function ensureParent(file) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
}

function writePrivate(file, content) {
  ensureParent(file);
  writeFileSync(file, content, { mode: 0o600 });
  chmodSync(file, 0o600);
}

export function sanitizeFile(input, output) {
  if (resolve(input) === resolve(output)) throw new Error('Input and output files must differ');
  const sanitized = sanitizeText(readFileSync(input, 'utf8'));
  writePrivate(output, sanitized);
  return sanitized;
}

function collectFiles(directory, base = directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) files.push(...collectFiles(path, base));
    else if (entry.isFile()) files.push(path);
  }
  return files.sort();
}

export function sanitizeDirectory(input, output, env = process.env) {
  const source = resolve(input);
  const target = resolve(output);
  if (source === target || target.startsWith(source + sep) || source.startsWith(target + sep)) {
    throw new Error('Input and output directories must not overlap');
  }
  const files = collectFiles(source);
  for (const file of files) {
    const extension = extname(file).toLowerCase();
    if (!TEXT_EXTENSIONS.has(extension) && !IMAGE_EXTENSIONS.has(extension)) {
      throw new Error(`Unsupported artifact extension: ${extension || '<none>'}`);
    }
  }
  mkdirSync(target, { recursive: true, mode: 0o700 });
  const manifest = [];
  for (const file of files) {
    const extension = extname(file).toLowerCase();
    const destination = resolve(target, relative(source, file));
    const name = relative(source, file).split(sep).join('/');
    if (TEXT_EXTENSIONS.has(extension)) {
      const content = sanitizeText(readFileSync(file, 'utf8'));
      writePrivate(destination, content);
      manifest.push({ path: name, kind: 'sanitized-text', bytes: Buffer.byteLength(content), sha256: sha256(content) });
    } else {
      ensureParent(destination);
      copyFileSync(file, destination);
      writePrivate(destination, readFileSync(destination));
      const content = readFileSync(destination);
      manifest.push({ path: name, kind: 'binary-copied-review-required', bytes: content.length, sha256: sha256(content) });
    }
  }
  const proof = {
    version: 1,
    sanitizer: 'ci-log-sanitizer.mjs',
    ci: ciContext(env),
    files: manifest
  };
  writePrivate(resolve(target, 'proof-manifest.json'), JSON.stringify(proof, null, 2) + '\n');
  return proof;
}

function main(args) {
  if (args[0] === '--directory' && args.length === 3) {
    const proof = sanitizeDirectory(args[1], args[2]);
    process.stdout.write(JSON.stringify({ files: proof.files.length, headSha: proof.ci.headSha }) + '\n');
    return;
  }
  if (args.length === 2 && !args[0].startsWith('--')) {
    sanitizeFile(args[0], args[1]);
    return;
  }
  throw new Error('Usage: ci-log-sanitizer.mjs <input> <output> | --directory <input-dir> <output-dir>');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`CI sanitizer failed: ${error.message}\n`);
    process.exitCode = 2;
  }
}
