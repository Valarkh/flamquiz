import assert from 'node:assert/strict';

const QUOTA_PATH = /^\/profiles\/[0-9a-f-]{36}\/ai\/quota$/;

export function assertNoAiGeneration(requests) {
  const forbidden = [];
  for (const request of requests) {
    assert.equal(typeof request, 'object');
    assert.equal(typeof request.method, 'string');
    assert.equal(typeof request.url, 'string');
    const url = new URL(request.url);
    const quotaRead = request.method.toUpperCase() === 'GET' && QUOTA_PATH.test(url.pathname);
    if (!quotaRead) forbidden.push(request);
  }
  assert.deepEqual(forbidden, []);
}
