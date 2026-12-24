import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isValidEmail,
  isValidFormspreeUrl,
  validateContactPayload,
} from '../../backend/src/validators/contactValidator.js';
import {
  isApprovedGitHubUsername,
  isApprovedProjectId,
  parseForceFlag,
} from '../../backend/src/validators/projectSyncValidator.js';

describe('Backend Validators', () => {
  it('validates contact email addresses accurately', () => {
    assert.equal(isValidEmail('hari@example.com'), true);
    assert.equal(isValidEmail('user.name+tag@domain.co.in'), true);
    assert.equal(isValidEmail('not-an-email'), false);
    assert.equal(isValidEmail('a..b@domain.com'), false);
    assert.equal(isValidEmail('bad@localhost'), false);
  });

  it('restricts Formspree endpoints strictly to HTTPS formspree.io hosts', () => {
    assert.equal(isValidFormspreeUrl('https://formspree.io/f/abcd1234'), true);
    assert.equal(isValidFormspreeUrl('http://formspree.io/f/abcd1234'), false);
    assert.equal(isValidFormspreeUrl('https://evil.example.com/formspree.io'), false);
  });

  it('validates contact form payload lengths and rejects malformed JSON strings', () => {
    const valid = validateContactPayload({
      name: 'Guruvu Hari',
      email: 'hari@example.com',
      subject: 'Portfolio Inquiry',
      message: 'Hello, reaching out regarding an opportunity.',
    });
    assert.equal(valid.ok, true);

    const shortName = validateContactPayload({
      name: 'A',
      email: 'hari@example.com',
      subject: 'Hi',
      message: 'Hello world test message',
    });
    assert.equal(shortName.ok, false);

    const badJson = validateContactPayload('{not-json');
    assert.equal(badJson.ok, false);
    if (!badJson.ok) assert.equal(badJson.status, 400);
  });

  it('allows only approved project IDs and GitHub usernames', () => {
    assert.equal(isApprovedProjectId('jobhub-pro'), true);
    assert.equal(isApprovedProjectId('healthlead-ai'), true);
    assert.equal(isApprovedProjectId('evil-host'), false);

    assert.equal(isApprovedGitHubUsername('harig9'), true);
    assert.equal(isApprovedGitHubUsername('guruvugallahari9'), true);
    assert.equal(isApprovedGitHubUsername('octocat'), false);

    assert.equal(parseForceFlag('1'), true);
    assert.equal(parseForceFlag('true'), true);
    assert.equal(parseForceFlag('0'), false);
  });
});
