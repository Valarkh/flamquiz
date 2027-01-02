const SERVER_SECRET_NAMES = Object.freeze([
  'SUPABASE_SERVICE_ROLE_KEY',
  'DATABASE_URL',
  'AI_API_KEY',
  'GEMINI_API_KEY',
  'GOOGLE_API_KEY',
  'PIN_PEPPER',
  'REVISION_OFFLINE_PRIVATE_KEY',
  'REVISION_OFFLINE_KEYRING'
]);

export function assertHostingerHttpsUrl(value, label) {
  let url;
  try { url = new URL(value); } catch { throw new Error(`${label} is not a valid URL`); }
  if (url.protocol !== 'https:') throw new Error(`${label} must use HTTPS for Hostinger deployment`);
  if (url.username || url.password || url.search || url.hash) {
    throw new Error(`${label} must not contain credentials, query or fragment`);
  }
  return url.origin;
}

export function assertNoServerSecrets(env = process.env) {
  const present = SERVER_SECRET_NAMES.filter(name => typeof env[name] === 'string' && env[name].length > 0);
  if (present.length > 0) throw new Error(`server secrets must not be present in frontend build environment: ${present.join(', ')}`);
}
