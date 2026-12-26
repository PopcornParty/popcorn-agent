import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const config = JSON.parse(readFileSync(new URL('../.devcontainer/devcontainer.json',import.meta.url),'utf8'));
const installScript = readFileSync(new URL('../.devcontainer/install-ollama.sh',import.meta.url),'utf8');
const startScript = readFileSync(new URL('../.devcontainer/start-services.sh',import.meta.url),'utf8');

test('Codespaces installs Ollama and starts the cloud app automatically', () => {
  assert.ok(config.postCreateCommand.includes('install-ollama.sh'));
  assert.ok(config.postStartCommand.includes('start-services.sh'));
  assert.ok(installScript.includes('https://ollama.com/install.sh'));
  assert.ok(startScript.includes('ollama serve'));
  assert.ok(startScript.includes('npm run engine'));
  assert.ok(startScript.includes('npm run vite'));
  assert.ok(startScript.includes('127.0.0.1:5173'));
});

test('Codespaces exposes only the private web preview and keeps the engine private', () => {
  assert.deepEqual(config.forwardPorts,[5173,8787]);
  assert.equal(config.portsAttributes['5173'].visibility,'private');
  assert.equal(config.portsAttributes['8787'].visibility,'private');
  assert.equal(config.portsAttributes['5173'].onAutoForward,'openBrowser');
  assert.doesNotMatch(JSON.stringify(config.forwardPorts),/11434/);
});

test('Codespaces does not download the multi-gigabyte model during workspace creation', () => {
  assert.doesNotMatch(installScript,/ollama pull/);
  assert.ok(installScript.includes('downloaded from Popcorn Agent settings'));
});
