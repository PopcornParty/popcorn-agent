import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSandboxedPreviewDocument } from '../sandbox-preview.js';

test('preview adds a restrictive CSP inside an existing head', () => {
  const html = '<!doctype html><html><head><title>Game</title></head><body>Ready</body></html>';
  const result = buildSandboxedPreviewDocument(html);
  assert.match(result, /<head><meta http-equiv="Content-Security-Policy"/);
  assert.match(result, /connect-src 'none'/);
  assert.match(result, /form-action 'none'/);
  assert.match(result, /<title>Game<\\/title>/);
});

test('preview creates a head when the document has no head', () => {
  const result = buildSandboxedPreviewDocument('<html><body>Game</body></html>');
  assert.match(result, /<html><head><meta http-equiv="Content-Security-Policy"/);
});

test('preview wraps an HTML fragment as a complete document', () => {
  const result = buildSandboxedPreviewDocument('<h1>Platformer</h1>');
  assert.match(result, /^<!doctype html><html><head>/);
  assert.match(result, /<body><h1>Platformer<\\/h1><\\/body>/);
});

test('preview removes refresh, existing CSP and base tags', () => {
  const result = buildSandboxedPreviewDocument('<html><head><meta http-equiv="refresh" content="0;url=https://example.com"><meta http-equiv="Content-Security-Policy" content="default-src *"><base href="https://example.com/"></head></html>');
  assert.equal((result.match(/Content-Security-Policy/g) || []).length,1);
  assert.doesNotMatch(result, /http-equiv="refresh"/i);
  assert.doesNotMatch(result, /<base\\b/i);
});

test('preview rejects non-text and oversized documents', () => {
  assert.throws(() => buildSandboxedPreviewDocument(null), /must be a string/);
  assert.throws(() => buildSandboxedPreviewDocument('x'.repeat(200001)), /limited to 200,000/);
});
