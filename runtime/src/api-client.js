export class RuntimeApiError extends Error {
  constructor(status, code, message, retryable = false, details = undefined, snapshot = undefined, conflictId = undefined) {
    super(message || "Flam'Quiz service request failed");
    this.name = "RuntimeApiError";
    this.status = status;
    this.code = code || "API_ERROR";
    this.retryable = retryable === true;
    if (details !== undefined) this.details = details;
    if (snapshot !== undefined) this.snapshot = snapshot;
    if (conflictId !== undefined) this.conflictId = conflictId;
  }
}

function assert(condition, message) {
  if (!condition) throw new TypeError(message);
}

export function createApiClient({ baseUrl, getAccessToken, getDeviceId, fetchImpl = globalThis.fetch, getSession = null, beforeRequest = null }) {
  assert(typeof baseUrl === "string" && baseUrl.length > 0, "baseUrl is required");
  assert(typeof getAccessToken === "function", "getAccessToken is required");
  assert(typeof getDeviceId === "function", "getDeviceId is required");
  assert(typeof fetchImpl === "function", "fetchImpl is required");
  assert(getSession === null || typeof getSession === "function", "getSession must be a function");
  assert(beforeRequest === null || typeof beforeRequest === "function", "beforeRequest must be a function");

  async function request(path, { method = "GET", body, signal, requireDevice = true, p9RuleVersion = undefined, bypassP9 = false } = {}) {
    assert(typeof path === "string" && path.startsWith("/") && !path.startsWith("//"), "API path must be absolute-path relative");
    const session = getSession ? await getSession({ bypassP9 }) : null;
    const token = session?.access_token ?? await getAccessToken();
    if (!token) throw new RuntimeApiError(401, "SESSION_REQUIRED", "Authentication is required");
    let deviceId = null;
    if (requireDevice) {
      deviceId = await getDeviceId();
      if (!deviceId) throw new RuntimeApiError(401, "DEVICE_REQUIRED", "This device must be enrolled first");
    }
    const headers = new Headers({ accept: "application/json", authorization: "Bearer " + token });
    if (deviceId) headers.set("x-device-id", deviceId);
    if (beforeRequest) {
      const p9Headers = await beforeRequest({ path, method, body, signal, session, token, deviceId, p9RuleVersion });
      for (const [name, value] of Object.entries(p9Headers || {})) headers.set(name, value);
    }
    if (body !== undefined) headers.set("content-type", "application/json");
    let response;
    try {
      response = await fetchImpl(new URL(path.replace(/^\//, ""), baseUrl.endsWith("/") ? baseUrl : baseUrl + "/"), {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body),
        signal, credentials: "omit", cache: "no-store", redirect: "error"
      });
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      throw new RuntimeApiError(0, "NETWORK_UNAVAILABLE", "The service could not be reached", true);
    }
    let payload = null;
    let validJson = true;
    try { payload = await response.json(); } catch { validJson = false; }
    if (!response.ok) {
      throw new RuntimeApiError(
        response.status, payload?.code, payload?.message,
        payload?.retryable === true, payload?.details, payload?.snapshot, payload?.conflictId
      );
    }
    if (!validJson || payload === null || typeof payload !== "object" || Array.isArray(payload) || payload.ok !== true) {
      throw new RuntimeApiError(
        response.status, "API_RESPONSE_INVALID",
        "The service returned an invalid success response", false
      );
    }
    return payload;
  }

  return Object.freeze({ request });
}
