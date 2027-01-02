export function resolveServerBinding(env = process.env) {
  const rawHost = env.HOST;
  const host = typeof rawHost === 'string' && rawHost.trim()
    ? rawHost.trim()
    : '127.0.0.1';
  const rawPort = env.PORT === undefined || env.PORT === '' ? '43229' : env.PORT;
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error('PORT is invalid');
  }
  return { host, port };
}
