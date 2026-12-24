import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import { describe, it } from 'node:test';
import { createCorsMiddleware } from '../../backend/src/middleware/cors.js';
import { createRateLimiter } from '../../backend/src/middleware/rateLimiter.js';
import { isPrivateOrLocalHostname, validateApprovedUrl } from '../../backend/src/utils/http.js';

function startTempServer(app: express.Express): Promise<{ url: string; close: () => Promise<void> }> {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      resolve({
        url: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise<void>((res) => server.close(() => res())),
      });
    });
  });
}

describe('Backend Middleware & Security Utils', () => {
  it('blocks private, loopback, and metadata hostnames', () => {
    assert.equal(isPrivateOrLocalHostname('localhost'), true);
    assert.equal(isPrivateOrLocalHostname('127.0.0.1'), true);
    assert.equal(isPrivateOrLocalHostname('169.254.169.254'), true);
    assert.equal(isPrivateOrLocalHostname('10.0.0.5'), true);
    assert.equal(isPrivateOrLocalHostname('192.168.1.10'), true);
    assert.equal(isPrivateOrLocalHostname('jobhub-pro.ai.studio'), false);
  });

  it('validates approved HTTPS URLs strictly against expected host', () => {
    assert.equal(
      validateApprovedUrl('https://jobhub-pro.ai.studio/api/project-info', 'jobhub-pro.ai.studio', 'https://jobhub-pro.ai.studio'),
      'https://jobhub-pro.ai.studio/api/project-info'
    );
    assert.equal(
      validateApprovedUrl('http://jobhub-pro.ai.studio/', 'jobhub-pro.ai.studio', 'https://jobhub-pro.ai.studio'),
      undefined
    );
    assert.equal(
      validateApprovedUrl('https://evil.example.com/', 'jobhub-pro.ai.studio', 'https://jobhub-pro.ai.studio'),
      undefined
    );
  });

  it('enforces restricted CORS allowlist on preflight requests', async () => {
    const app = express();
    app.use('/api', createCorsMiddleware(['https://allowed.example.com']));
    app.get('/api/ping', (_req, res) => res.json({ ok: true }));

    const srv = await startTempServer(app);
    try {
      const okPre = await fetch(`${srv.url}/api/ping`, {
        method: 'OPTIONS',
        headers: { Origin: 'https://allowed.example.com' },
      });
      assert.equal(okPre.status, 204);
      assert.equal(okPre.headers.get('access-control-allow-origin'), 'https://allowed.example.com');

      const blockedPre = await fetch(`${srv.url}/api/ping`, {
        method: 'OPTIONS',
        headers: { Origin: 'https://evil.example.com' },
      });
      assert.equal(blockedPre.status, 403);
    } finally {
      await srv.close();
    }
  });

  it('enforces sliding-window rate limiting', async () => {
    const app = express();
    app.get(
      '/limited',
      createRateLimiter({ windowMs: 10_000, maxRequests: 2, keyPrefix: 'test-rl' }),
      (_req, res) => res.json({ ok: true })
    );

    const srv = await startTempServer(app);
    try {
      assert.equal((await fetch(`${srv.url}/limited`)).status, 200);
      assert.equal((await fetch(`${srv.url}/limited`)).status, 200);
      const third = await fetch(`${srv.url}/limited`);
      assert.equal(third.status, 429);
      assert.ok(third.headers.get('retry-after'));
    } finally {
      await srv.close();
    }
  });
});
