export class HttpError extends Error {
  constructor(status, code, message, { retryable = false, details = undefined } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryable = retryable;
    this.details = details;
  }
}

export function assert(condition, status, code, message, options = {}) {
  if (!condition) throw new HttpError(status, code, message, options);
}

export async function readJson(req, limit = 65536) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    assert(size <= limit, 413, 'PAYLOAD_TOO_LARGE', 'request body is too large');
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    assert(value !== null && typeof value === 'object' && !Array.isArray(value), 400, 'INVALID_JSON', 'JSON object required');
    return value;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, 'INVALID_JSON', 'invalid JSON body');
  }
}

export function sendJson(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff'
  });
  res.end(body);
}

export function bearerToken(req) {
  const header = req.headers.authorization || '';
  const match = /^Bearer ([A-Za-z0-9._~-]+)$/.exec(header);
  assert(match, 401, 'SESSION_INVALID', 'valid bearer session required');
  return match[1];
}

export function deviceId(req) {
  const value = req.headers['x-device-id'];
  assert(typeof value === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(value), 401, 'DEVICE_REQUIRED', 'enrolled device required');
  return value;
}

export function errorResponse(error) {
  if (error instanceof HttpError) {
    return {
      status: error.status,
      body: {
        ok: false,
        code: error.code,
        message: error.message,
        retryable: error.retryable,
        ...(error.details === undefined ? {} : { details: error.details })
      }
    };
  }
  if (error?.code === '23505' || error?.code === '23503') {
    return {
      status: 409,
      body: { ok: false, code: 'RESOURCE_CONFLICT', message: 'resource conflicts with an existing record', retryable: false }
    };
  }
  if (error?.code === '40001' || error?.code === '40P01') {
    return {
      status: 503,
      body: { ok: false, code: 'TRANSACTION_RETRY', message: 'transaction must be retried', retryable: true }
    };
  }
  if (error?.code === 'INVALID_OPERATION' || error?.name === 'M153Error') {
    const status = error.code === 'FORBIDDEN' ? 403 : error.code === 'QUIZ_VERSION_CONFLICT' ? 409 : 400;
    return {
      status,
      body: { ok: false, code: error.code || 'INVALID_OPERATION', message: error.message, retryable: false }
    };
  }
  return {
    status: 500,
    body: { ok: false, code: 'INTERNAL_ERROR', message: 'internal server error', retryable: false }
  };
}
