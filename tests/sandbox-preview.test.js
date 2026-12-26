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
  assert.ok(result.includes('unhandledrejection'));
  assert.ok(result.includes('console[kind]'));
});

test('preview diagnostics are bounded and do not enable network access', () => {
  const result = buildSandboxedPreviewDocument('<canvas></canvas>');
  assert.ok(result.includes('sent>=30'));
  assert.ok(result.includes("connect-src 'none'"));
  assert.ok(result.includes("default-src 'none'"));
});

test('preview embeds proposed local CSS and classic JavaScript files', () => {
  const result = buildSandboxedPreviewDocument('<link rel="stylesheet" href="./css/game.css"><script src="js/game.js"></script>',[
    {path:'css/game.css',content:'body{background:#123}'},
    {path:'js/game.js',content:'window.gameReady=true;'}
  ]);
  assert.ok(result.includes('<style>body{background:#123}</style>'));
  assert.ok(result.includes('<script>window.gameReady=true;</script>'));
  assert.equal(result.includes('src="js/game.js"'),false);
});

test('preview embeds proposed local images as data URLs', () => {
  const result = buildSandboxedPreviewDocument('<img src="assets/hero.png">',[{path:'assets/hero.png',content:'image-bytes'}]);
  assert.ok(result.includes('src="data:image/png;base64,'));
});

test('preview refuses path traversal and leaves unsupported module imports untouched', () => {
  const result = buildSandboxedPreviewDocument('<script src="../outside.js"></script><script type="module" src="./game.js"></script>',[
    {path:'outside.js',content:'window.bad=true;'},
    {path:'game.js',content:'window.module=true;'}
  ]);
  assert.ok(result.includes('src="../outside.js"'));
  assert.ok(result.includes('type="module" src="./game.js"'));
});

test('preview bounds proposed assets and proposal count', () => {
  assert.throws(() => buildSandboxedPreviewDocument('<p>x</p>',new Array(21).fill({path:'a',content:''})),/at most 20/);
  assert.throws(() => buildSandboxedPreviewDocument('x'.repeat(200001)),/limited to 200,000/);
});


test('preview bundles local images referenced from proposed CSS', () => {
  const result = buildSandboxedPreviewDocument('<link rel="stylesheet" href="css/game.css">',[
    {path:'css/game.css',content:'body{background-image:url("../images/scene.png")} .hero{background:url(../images/hero.webp)}'},
    {path:'images/scene.png',content:'scene-bytes'},
    {path:'images/hero.webp',content:'hero-bytes'}
  ]);
  assert.equal((result.match(/data:image\\//g) || []).length,2);
  assert.ok(result.includes('background-image:url("data:image/png;base64,'));
  assert.ok(result.includes('background:url("data:image/webp;base64,'));
});

test('preview inlines nested proposed CSS imports and prevents import cycles', () => {
  const result = buildSandboxedPreviewDocument('<link rel="stylesheet" href="css/main.css">',[
    {path:'css/main.css',content:'@import "./theme.css"; body{color:white}'},
    {path:'css/theme.css',content:'@import "./main.css"; h1{color:red}'}
  ]);
  assert.ok(result.includes('h1{color:red}'));
  assert.ok(result.includes('body{color:white}'));
  assert.equal((result.match(/<style>/g) || []).length,1);
});
