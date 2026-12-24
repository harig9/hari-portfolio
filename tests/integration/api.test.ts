import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../../backend/src/app.js';

describe('Full-Stack API Integration', () => {
  let server: http.Server;
  let baseUrl = '';

  before(async () => {
    const app = createApp({ mountAssets: true, serveFrontendDist: false });
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('GET /api/health returns healthy structured status', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const data = (await res.json()) as Record<string, unknown>;
    assert.equal(data.ok, true);
    assert.equal(data.status, 'healthy');
    assert.equal(data.service, 'hari-portfolio-api');
  });

  it('GET /api/assets-status confirms photo, all 7 certificates, thumbnails, and railway viewer', async () => {
    const res = await fetch(`${baseUrl}/api/assets-status`);
    assert.equal(res.status, 200);
    const data = (await res.json()) as {
      ok: boolean;
      photo: boolean;
      railwayViewer: boolean;
      certificates: Record<string, boolean>;
      certificateThumbnails: Record<string, boolean>;
    };
    assert.equal(data.ok, true);
    assert.equal(data.photo, true);
    assert.equal(data.railwayViewer, true);
    assert.equal(Object.values(data.certificates).every(Boolean), true);
    assert.equal(Object.keys(data.certificates).length, 7);
    assert.equal(Object.values(data.certificateThumbnails).every(Boolean), true);
  });

  it('GET /api/project-sync rejects unapproved project IDs with 400', async () => {
    const res = await fetch(`${baseUrl}/api/project-sync?projectId=unknown-project`);
    assert.equal(res.status, 400);
    const data = (await res.json()) as { ok: boolean };
    assert.equal(data.ok, false);
  });

  it('GET /api/github-profile rejects unapproved usernames with 400', async () => {
    const res = await fetch(`${baseUrl}/api/github-profile?username=octocat`);
    assert.equal(res.status, 400);
    const data = (await res.json()) as { ok: boolean };
    assert.equal(data.ok, false);
  });

  it('POST /api/contact validates invalid payload with 400 JSON', async () => {
    const res = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'X', email: 'bad', subject: 'Hi', message: 'short' }),
    });
    assert.equal(res.status, 400);
    const data = (await res.json()) as { ok: boolean; error?: string };
    assert.equal(data.ok, false);
    assert.ok(data.error);
  });

  it('POST /api/contact returns 400 JSON for malformed JSON syntax', async () => {
    const res = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    assert.equal(res.status, 400);
    const data = (await res.json()) as { ok: boolean; code?: string };
    assert.equal(data.ok, false);
    assert.equal(data.code, 'INVALID_JSON');
  });

  it('GET /api/does-not-exist returns structured 404 JSON', async () => {
    const res = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(res.status, 404);
    const data = (await res.json()) as { ok: boolean; code?: string };
    assert.equal(data.ok, false);
    assert.equal(data.code, 'NOT_FOUND');
  });

  it('GET /assets/does-not-exist.pdf returns 404 plain text (never HTML SPA fallback)', async () => {
    const res = await fetch(`${baseUrl}/assets/does-not-exist.pdf`);
    assert.equal(res.status, 404);
    assert.match(res.headers.get('content-type') || '', /text\/plain/i);
  });

  it('GET /assets/certificates/python-programming-reliance-foundation.pdf returns valid PDF bytes', async () => {
    const res = await fetch(`${baseUrl}/assets/certificates/python-programming-reliance-foundation.pdf`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /application\/pdf/i);
    assert.equal(res.headers.get('accept-ranges'), 'bytes');
    const buf = new Uint8Array(await res.arrayBuffer());
    assert.equal(new TextDecoder().decode(buf.slice(0, 5)), '%PDF-');
  });
});
