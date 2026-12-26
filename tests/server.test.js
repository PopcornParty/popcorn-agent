import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';

const port = 18787;
const base = 'http://127.0.0.1:' + port;
let child;

before(async () => {
  child = spawn(process.execPath, ['server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, AGENT_PORT: String(port) },
    stdio: 'ignore'
  });
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    if (child.exitCode !== null) throw new Error('Agent server exited before becoming ready.');
    try {
      const response = await fetch(base + '/api/health');
      if (response.ok) { ready = true; break; }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.equal(ready, true, 'Agent server should become ready');
});

after(async () => {
  if (child && child.exitCode === null) {
    child.kill();
    await Promise.race([once(child, 'exit'), new Promise(resolve => setTimeout(resolve, 1000))]);
  }
});

test('health endpoint reports runtime and Ollama status', async () => {
  const response = await fetch(base + '/api/health');
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.ok, true);
  assert.equal(data.service, 'popcorn-agent-engine');
  assert.equal(data.runtime, 'local');
  assert.equal(data.previewUrl, '');
  assert.equal(typeof data.localAI.online, 'boolean');
  assert.ok(Array.isArray(data.localAI.models));
});

test('local model pull rejects invalid model identifiers', async () => {
  const response = await fetch(base + '/api/ollama/pull', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
    body: JSON.stringify({ model: '../unexpected' })
  });
  assert.equal(response.status, 400);
  const data = await response.json();
  assert.match(data.error, /Invalid model name/);
});

test('oversized request bodies are rejected', async () => {
  const response = await fetch(base + '/api/github/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
    body: JSON.stringify({ payload: 'x'.repeat(2_000_001) })
  });
  assert.equal(response.status, 400);
  const data = await response.json();
  assert.match(data.error, /Request is too large/);
});

test('unknown routes return 404', async () => {
  const response = await fetch(base + '/not-a-route');
  assert.equal(response.status, 404);
});

test('cross-origin agent requests are rejected', async () => {
  const response = await fetch(base + '/api/agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://example.com' },
    body: JSON.stringify({})
  });
  assert.equal(response.status, 403);
});

test('agent requests require an authenticated GitHub session', async () => {
  const response = await fetch(base + '/api/agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
    body: JSON.stringify({})
  });
  assert.equal(response.status, 401);
  const data = await response.json();
  assert.match(data.error, /GitHub session expired/);
});

test('creating a review branch requires an authenticated GitHub session', async () => {
  const response = await fetch(base + '/api/apply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
    body: JSON.stringify({ approved: false })
  });
  assert.equal(response.status, 401);
  const data = await response.json();
  assert.match(data.error, /GitHub session expired/);
});

test('other local web origins are rejected', async () => {
  const response = await fetch(base + '/api/agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:8000' },
    body: JSON.stringify({})
  });
  assert.equal(response.status, 403);
});

test('GitHub Codespaces preview origin is allowed only when forwarded host matches', async () => {
  const allowed = await fetch(base + '/api/agent', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://abc123-5173.app.github.dev',
      'x-forwarded-host': 'abc123-5173.app.github.dev',
      'x-forwarded-proto': 'https'
    },
    body: JSON.stringify({})
  });
  assert.equal(allowed.status, 401, 'A matching Codespaces origin should reach session validation');

  const rejected = await fetch(base + '/api/agent', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://abc123-5173.app.github.dev',
      'x-forwarded-host': 'different-5173.app.github.dev',
      'x-forwarded-proto': 'https'
    },
    body: JSON.stringify({})
  });
  assert.equal(rejected.status, 403, 'A mismatched forwarded host must be rejected');
});
