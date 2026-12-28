import { fail, isRecord } from './errors.js';

export function canonicalize(value) {
  const ancestors = new Set();

  function visit(current) {
    if (current === null || typeof current === 'string' || typeof current === 'boolean') {
      return JSON.stringify(current);
    }
    if (typeof current === 'number') {
      if (!Number.isFinite(current)) fail('INVALID_OPERATION', 'Non-finite numbers cannot be canonicalized');
      return JSON.stringify(current);
    }
    if (typeof current !== 'object') {
      fail('INVALID_OPERATION', 'Unsupported canonical value');
    }
    if (ancestors.has(current)) fail('INVALID_OPERATION', 'Cyclic values cannot be canonicalized');
    ancestors.add(current);
    let result;
    if (Array.isArray(current)) {
      result = `[${current.map((entry) => visit(entry)).join(',')}]`;
    } else if (isRecord(current)) {
      const keys = Object.keys(current).sort();
      result = `{${keys.map((key) => {
        if (current[key] === undefined) fail('INVALID_OPERATION', 'Undefined values cannot be canonicalized');
        return `${JSON.stringify(key)}:${visit(current[key])}`;
      }).join(',')}}`;
    } else {
      fail('INVALID_OPERATION', 'Unsupported canonical object');
    }
    ancestors.delete(current);
    return result;
  }

  return visit(value);
}

export async function hashCanonical(hashPort, value) {
  if (!hashPort || typeof hashPort.sha256 !== 'function') {
    fail('INVALID_OPERATION', 'HashPort.sha256 is required');
  }
  const digest = await hashPort.sha256(canonicalize(value));
  if (typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest)) {
    fail('SERVER_RESPONSE_INVALID', 'HashPort returned an invalid SHA-256 digest');
  }
  return digest;
}
