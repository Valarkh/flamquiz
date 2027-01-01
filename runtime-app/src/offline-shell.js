const CONFIG_MESSAGE = "flamquiz:cache-public-config";

function publish(windowImpl, status, code = null) {
  const detail = { status, ...(code ? { code } : {}) };
  windowImpl?.document?.documentElement?.setAttribute("data-offline-shell", status);
  if (code) windowImpl?.document?.documentElement?.setAttribute("data-offline-shell-error", code);
  else windowImpl?.document?.documentElement?.removeAttribute("data-offline-shell-error");
  if (windowImpl?.CustomEvent && windowImpl?.dispatchEvent) {
    windowImpl.dispatchEvent(new windowImpl.CustomEvent("flamquiz:offline-shell", { detail }));
  }
}

function postPublicConfig(windowImpl, worker, config) {
  return new Promise((resolve, reject) => {
    if (!worker) {
      reject(new Error("offline worker unavailable"));
      return;
    }
    const channel = new windowImpl.MessageChannel();
    const timer = windowImpl.setTimeout(() => {
      channel.port1.close();
      reject(new Error("offline config acknowledgement timeout"));
    }, 10000);
    channel.port1.onmessage = event => {
      windowImpl.clearTimeout(timer);
      channel.port1.close();
      if (event.data?.ok) resolve();
      else reject(new Error(event.data?.code || "PUBLIC_CONFIG_REJECTED"));
    };
    worker.postMessage({ type: CONFIG_MESSAGE, config }, [channel.port2]);
  });
}

async function waitForReady(navigatorImpl, windowImpl) {
  let timer;
  try {
    return await Promise.race([
      navigatorImpl.serviceWorker.ready,
      new Promise((_, reject) => {
        timer = windowImpl.setTimeout(() => reject(new Error("OFFLINE_INSTALL_TIMEOUT")), 15000);
      })
    ]);
  } finally {
    windowImpl.clearTimeout(timer);
  }
}

export async function registerOfflineShell({ config, navigatorImpl = globalThis.navigator, windowImpl = globalThis.window } = {}) {
  if (import.meta.env?.DEV) {
    publish(windowImpl, "development");
    return null;
  }
  if (!navigatorImpl?.serviceWorker) {
    publish(windowImpl, "unsupported");
    return null;
  }
  publish(windowImpl, "installing");
  let updateAvailable = false;
  try {
    const registration = await navigatorImpl.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
    registration.addEventListener("updatefound", () => {
      const worker = registration.installing;
      worker?.addEventListener("statechange", () => {
        if (worker.state === "installed" && navigatorImpl.serviceWorker.controller) {
          updateAvailable = true;
          publish(windowImpl, "update-available");
        }
        if (worker.state === "redundant" && !registration.active) publish(windowImpl, "error", "INSTALL_FAILED");
      });
    });
    const ready = await waitForReady(navigatorImpl, windowImpl);
    if (config) await postPublicConfig(windowImpl, ready.active, config);
    publish(windowImpl, updateAvailable ? "update-available" : "ready");
    return registration;
  } catch {
    const controlled = Boolean(navigatorImpl.serviceWorker.controller);
    publish(windowImpl, controlled ? "ready" : "error", controlled ? null : "REGISTRATION_FAILED");
    return null;
  }
}
