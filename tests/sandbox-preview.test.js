import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSandboxedPreviewDocument } from '../sandbox-preview.js';

test('preview adds a restrictive CSP before HTML content', () => {
  const result = buildSandboxedPreviewDocument('<!doctype html><html><head><title>Game</title></head><body>Ready</body></html>');
  assert.ok(result.startsWith('<!doctype html><html><head><meta http-equiv="Content-Security-Policy"'));
  assert.ok(result.includes("connect-src 'none'"));
  assert.ok(result.includes("form-action 'none'"));
  assert.ok(result.includes('</title>'));
});

test('preview creates a valid document shell when the input has no head', () => {
  const result = buildSandboxedPreviewDocument('<html><body>Game</body></html>');
  assert.ok(result.includes('<head><meta http-equiv="Content-Security-Policy"'));
  assert.ok(result.includes('<body>Game'));
});

test('preview wraps an HTML fragment as a complete document', () => {
  const result = buildSandboxedPreviewDocument('<h1>Platformer</h1>');
  assert.ok(result.startsWith('<!doctype html><html><head>'));
  assert.ok(result.includes('<body><h1>Platformer</h1></body>'));
});

test('preview removes refresh, existing CSP and base tags', () => {
  const result = buildSandboxedPreviewDocument('<html><head><meta http-equiv="refresh" content="0;url=https://example.com"><meta http-equiv="Content-Security-Policy" content="default-src *"><base href="https://example.com/"></head></html>');
  assert.equal((result.match(/Content-Security-Policy/g) || []).length,1);
  assert.equal(result.includes('http-equiv="refresh"'),false);
  assert.equal(result.includes('<base'),false);
});

test('preview rejects non-text and oversized documents', () => {
  assert.throws(() => buildSandboxedPreviewDocument(null), /must be a string/);
  assert.throws(() => buildSandboxedPreviewDocument('x'.repeat(200001)), /limited to 200,000/);
});

test('preview moves early executable content behind the injected policy', () => {
  const result = buildSandboxedPreviewDocument('<script>window.previewStarted=true;</script><html><head></head><body>Game</body></html>');
  assert.ok(result.indexOf('Content-Security-Policy') < result.indexOf('<script>'));
  assert.ok(result.includes("connect-src 'none'"));
});

test('preview only permits Three.js package scripts from the two approved CDNs', () => {
  const result = buildSandboxedPreviewDocument('<p>Game</p>');
  assert.ok(result.includes('https://cdn.jsdelivr.net/npm/three@*/'));
  assert.ok(result.includes('https://unpkg.com/three@*/'));
  assert.equal(result.includes('https://evil.example'),false);
});

test('preview injects runtime diagnostics after CSP and before project scripts', () => {
  const result = buildSandboxedPreviewDocument('<script>throw new Error("game broke")</script>');
  const policyIndex = result.indexOf('Content-Security-Policy');
  const diagnosticsIndex = result.indexOf('__popcornPreview');
  const projectScriptIndex = result.indexOf('throw new Error');
  assert.ok(policyIndex >= 0 && policyIndex < diagnosticsIndex);
  assert.ok(diagnosticsIndex < projectScriptIndex);
  assert.ok(result.includes("unhandledrejection"));
  assert.ok(result.includes("console[kind]"));
});

test('preview diagnostics are bounded and do not enable network access', () => {
  const result = buildSandboxedPreviewDocument('<canvas></canvas>');
  assert.ok(result.includes('sent>=30'));
  assert.ok(result.includes("connect-src 'none'"));
  assert.ok(result.includes("default-src 'none'"));
});
