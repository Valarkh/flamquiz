export function resolveServerBinding(env = process.env) {
  const rawHost = env.HOST;
  const host = typeof rawHost === 'string' && rawHost.trim()
    ? rawHost.trim()
    : env.PORT !== undefined && env.PORT !== '' ? '0.0.0.0' : '127.0.0.1';
  const rawPort = env.PORT === undefined || env.PORT === '' ? '43229' : env.PORT;
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error('PORT is invalid');
  }
  return { host, port };
}

export function listenServer(server, env = process.env) {
  const { host, port } = resolveServerBinding(env);
  return new Promise((resolve, reject) => {
    const onError = error => {
      server.off('listening', onListening);
      reject(error);
    };
    const onListening = () => {
      server.off('error', onError);
      const address = server.address();
      resolve({ host, port: address.port });
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, host);
  });
}
