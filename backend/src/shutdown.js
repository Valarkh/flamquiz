export function createGracefulShutdown({ server, sql }) {
  let shutdownPromise = null;
  return function shutdown() {
    if (shutdownPromise) return shutdownPromise;
    shutdownPromise = (async () => {
      let closeError = null;
      try {
        await new Promise((resolve, reject) => {
          server.close(error => error ? reject(error) : resolve());
        });
      } catch (error) {
        closeError = error;
      }
      try {
        await sql.end();
      } catch (error) {
        if (!closeError) closeError = error;
      }
      if (closeError) throw closeError;
    })();
    return shutdownPromise;
  };
}
