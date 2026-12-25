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

test('health endpoint reports the local engine', async () => {
  const response = await fetch(base + '/api/health');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, service: 'popcorn-agent-local-engine' });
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

test('invalid agent requests return a readable 400 error', async () => {
  const response = await fetch(base + '/api/agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
    body: JSON.stringify({})
  });
  assert.equal(response.status, 400);
  const data = await response.json();
  assert.match(data.error, /Repository must use owner\/name format/);
});

test('creating a review branch requires explicit approval', async () => {
  const response = await fetch(base + '/api/apply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
    body: JSON.stringify({ approved: false })
  });
  assert.equal(response.status, 400);
  const data = await response.json();
  assert.match(data.error, /Explicit approval is required/);
});

test('other local web origins are rejected', async () => {
  const response = await fetch(base + '/api/agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:8000' },
    body: JSON.stringify({})
  });
  assert.equal(response.status, 403);
});
