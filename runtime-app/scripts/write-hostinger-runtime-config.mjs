// Génère runtime-app/public/runtime-config.json pour un build Hostinger distant.
// Séparé du générateur E2E loopback ; seules les origines HTTPS et la clé anon publique sont écrites.
import { writeFileSync } from 'node:fs';
import { createHash, createPublicKey } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseRevisionKeyring } from '../../runtime/src/revision-keyring.js';
import { assertHostingerHttpsUrl, assertNoServerSecrets } from './hostinger-runtime-config.js';

const appDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function envValue(...names) {
  for (const name of names) {
    const raw = process.env[name];
    if (raw) return raw.trim().replace(/^['"]|['"]$/g, '');
  }
  return '';
}


assertNoServerSecrets(process.env);
const apiBaseUrl = assertHostingerHttpsUrl(envValue('API_BASE_URL'), 'API_BASE_URL');
const supabaseUrl = assertHostingerHttpsUrl(envValue('SUPABASE_URL', 'API_URL'), 'SUPABASE_URL');
const anonKey = envValue('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'ANON_KEY', 'PUBLISHABLE_KEY');

if (!anonKey) throw new Error('anon/publishable key could not be resolved');
if (/^sb_secret_/i.test(anonKey)) throw new Error('refusing to write a secret key into public runtime config');
if (anonKey.startsWith('eyJ')) {
  let claims;
  try { claims = JSON.parse(Buffer.from(anonKey.split('.')[1], 'base64url').toString('utf8')); }
  catch { throw new Error('anon key JWT is malformed'); }
  if (claims.role !== 'anon') throw new Error('refusing to write a non-anon JWT into public runtime config');
} else if (!anonKey.startsWith('sb_publishable_')) {
  throw new Error('anon key must be a publishable key or a legacy anon JWT');
}

// Le fournisseur IA est activé uniquement par configuration publique explicite ; les clés IA restent côté backend.
const aiProvider = envValue('AI_RUNTIME_PROVIDER') === 'server' ? 'server' : 'unconfigured';
const revisionPublicKeyringRaw = envValue('REVISION_OFFLINE_PUBLIC_KEYRING');
let revisionPublicKey = envValue('REVISION_OFFLINE_PUBLIC_KEY') || null;
let revisionKeyring = null;
if (revisionPublicKeyringRaw) {
  if (revisionPublicKey) {
    throw new Error('public keyring build must not receive legacy or private revision keys');
  }
  try {
    revisionKeyring = parseRevisionKeyring(JSON.parse(revisionPublicKeyringRaw));
    for (const entry of revisionKeyring.keys) {
      const key = createPublicKey({ key: Buffer.from(entry.publicKey, 'base64url'), format: 'der', type: 'spki' });
      if (key.asymmetricKeyType !== 'ed25519') throw new Error('revision public key must be Ed25519');
      const bytes = key.export({ format: 'der', type: 'spki' });
      const keyId = createHash('sha256').update(bytes).digest('hex');
      if (keyId !== entry.keyId) throw new Error('revision keyring key id mismatch');
    }
  } catch {
    throw new Error('invalid revision public keyring');
  }
}
if (revisionPublicKey && !revisionKeyring) {
  const publicKey = createPublicKey({ key: Buffer.from(revisionPublicKey, 'base64url'), format: 'der', type: 'spki' });
  if (publicKey.asymmetricKeyType !== 'ed25519') throw new Error('revision offline key must be Ed25519');
  revisionPublicKey = Buffer.from(publicKey.export({ format: 'der', type: 'spki' })).toString('base64url');
}
const config = {
  schemaVersion: 1,
  api: { baseUrl: apiBaseUrl },
  supabase: { url: supabaseUrl, anonKey },
  ai: { provider: aiProvider },
  ...(revisionKeyring ? { revisionResources: { keyring: revisionKeyring } }
    : revisionPublicKey ? { revisionResources: { publicKey: revisionPublicKey } } : {})
};

const target = resolve(appDir, 'public', 'runtime-config.json');
writeFileSync(target, JSON.stringify(config, null, 2) + '\n', { mode: 0o600 });
console.log(JSON.stringify({ ok: true, target: 'runtime-app/public/runtime-config.json', apiBaseUrl, supabaseUrl }));
