import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { apiClient } from '../../frontend/src/services/apiClient.ts';

describe('Frontend API Client', () => {
  it('defaults to relative /api base URL for same-origin deployment', () => {
    assert.equal(apiClient.getBaseUrl(), '/api');
  });

  it('retries safe GET requests on transient HTTP 502 and recovers', async () => {
    const originalFetch = globalThis.fetch;
    let calls = 0;

    globalThis.fetch = (async () => {
      calls += 1;
      if (calls === 1) {
        return new Response(JSON.stringify({ ok: false, error: 'Bad gateway' }), {
          status: 502,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ ok: true, status: 'healthy' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    try {
      const result = await apiClient.checkHealth({ retries: 1 });
      assert.equal(calls, 2);
      assert.equal(result.ok, true);
      assert.equal(result.status, 200);
      assert.equal(result.data?.status, 'healthy');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('does not retry non-idempotent POST contact submissions', async () => {
    const originalFetch = globalThis.fetch;
    let calls = 0;

    globalThis.fetch = (async () => {
      calls += 1;
      return new Response(JSON.stringify({ ok: false, error: 'Temporary failure' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    try {
      const result = await apiClient.submitContact({
        name: 'Test User',
        email: 'test@example.com',
        subject: 'Hello',
        message: 'Testing non-retry POST behavior.',
      });
      assert.equal(calls, 1);
      assert.equal(result.ok, false);
      assert.equal(result.status, 502);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
