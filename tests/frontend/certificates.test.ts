import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  CERTIFICATES,
  PUBLIC_CERTIFICATE_COUNT,
  isLikelyHtmlResponse,
  validateBinarySignature,
} from '../../frontend/src/components/certificates.js';

const FRONTEND_PUBLIC_DIR = path.resolve(process.cwd(), 'frontend', 'public');

describe('Certificate Registry & Assets', () => {
  it('exposes exactly 7 public certificates with zero duplicate IDs', () => {
    assert.equal(PUBLIC_CERTIFICATE_COUNT, 7);
    assert.equal(CERTIFICATES.length, 7);
    const ids = new Set(CERTIFICATES.map((c) => c.id));
    assert.equal(ids.size, 7);
  });

  it('points every public certificate and thumbnail to an existing file with valid magic bytes', () => {
    for (const cert of CERTIFICATES) {
      assert.ok(cert.filePath.startsWith('/assets/certificates/'), `Unexpected path: ${cert.filePath}`);
      assert.ok(cert.thumbnailPath.startsWith('/assets/certificates/'), `Unexpected thumb: ${cert.thumbnailPath}`);

      const fileDisk = path.join(FRONTEND_PUBLIC_DIR, cert.filePath.replace(/^\/+/, ''));
      const thumbDisk = path.join(FRONTEND_PUBLIC_DIR, cert.thumbnailPath.replace(/^\/+/, ''));

      assert.ok(fs.existsSync(fileDisk), `Missing certificate file: ${fileDisk}`);
      assert.ok(fs.existsSync(thumbDisk), `Missing thumbnail file: ${thumbDisk}`);

      const bytes = new Uint8Array(fs.readFileSync(fileDisk));
      assert.equal(validateBinarySignature(bytes, cert.fileKind), true, `Bad signature for ${cert.fileName}`);
      assert.equal(isLikelyHtmlResponse(cert.mimeType, bytes), false, `HTML detected for ${cert.fileName}`);
    }
  });

  it('blocks HTML SPA fallbacks and invalid binary signatures', () => {
    const htmlBytes = new TextEncoder().encode('<!DOCTYPE html><html><body>404</body></html>');
    assert.equal(isLikelyHtmlResponse('text/html', htmlBytes), true);
    assert.equal(isLikelyHtmlResponse('application/pdf', htmlBytes), true);
    assert.equal(validateBinarySignature(htmlBytes, 'pdf'), false);
  });
});
