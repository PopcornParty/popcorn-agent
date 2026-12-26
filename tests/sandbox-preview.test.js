import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSandboxedPreviewDocument } from '../sandbox-preview.js';

test('preview adds a restrictive CSP inside an existing head', () => {
  const html = '<!doctype html><html><head><title>Game</title></head><body>Ready</body></html>';
  const result = buildSandboxedPreviewDocument(html);
  assert.match(result, /<head><meta http-equiv="Content-Security-Policy"/);
  assert.match(result, /connect-src 'none'/);
  assert.match(result, /form-action 'none'/);
  assert.ok(result.includes('</title>'));
});

test('preview creates a head when the document has no head', () => {
  const result = buildSandboxedPreviewDocument('<html><body>Game</body></html>');
  assert.match(result, /<html><head><meta http-equiv="Content-Security-Policy"/);
});

test('preview wraps an HTML fragment as a complete document', () => {
  const result = buildSandboxedPreviewDocument('<h1>Platformer</h1>');
  assert.match(result, /^<!doctype html><html><head>/);
  assert.ok(result.includes('<body><h1>Platformer</h1></body>'));
});

test('preview removes refresh, existing CSP and base tags', () => {
  const result = buildSandboxedPreviewDocument('<html><head><meta http-equiv="refresh" content="0;url=https://example.com"><meta http-equiv="Content-Security-Policy" content="default-src *"><base href="https://example.com/"></head></html>');
  assert.equal((result.match(/Content-Security-Policy/g) || []).length,1);
  assert.doesNotMatch(result, /http-equiv="refresh"/i);
  assert.doesNotMatch(result, /<base\b/i);
});

test('preview rejects non-text and oversized documents', () => {
  assert.throws(() => buildSandboxedPreviewDocument(null), /must be a string/);
  assert.throws(() => buildSandboxedPreviewDocument('x'.repeat(200001)), /limited to 200,000/);
});


test('preview moves early executable content behind the injected policy', () => {
  const result = buildSandboxedPreviewDocument('<script>window.previewStarted=true;</script><html><head></head><body>Game</body></html>');
  assert.ok(result.indexOf('Content-Security-Policy') < result.indexOf('<script>'));
  assert.match(result, /connect-src 'none'/);
});

test('preview only permits Three.js package scripts from the two approved CDNs', () => {
  const result = buildSandboxedPreviewDocument('<p>Game</p>');
  assert.match(result, /https:\\/\\/cdn\\.jsdelivr\\.net\\/npm\\/three@\\*\\//);
  assert.match(result, /https:\\/\\/unpkg\\.com\\/three@\\*\\//);
  assert.doesNotMatch(result, /script-src[^;]*https:\\/\\/evil\\.example/);
});
