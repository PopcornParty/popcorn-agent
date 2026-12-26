import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateProposals } from '../proposal-validation.js';

test('static validation accepts valid JavaScript and JSON', async () => {
  const result = await validateProposals([
    {path:'src/game.js',content:'export function start() { return true; }'},
    {path:'package.json',content:'{"type":"module","scripts":{"build":"vite build"}}'}
  ]);
  assert.equal(result.ok,true);
  assert.equal(result.checked,2);
  assert.deepEqual(result.errors,[]);
});

test('static validation reports JavaScript syntax errors', async () => {
  const result = await validateProposals([{path:'src/broken.js',content:'export function {'}]);
  assert.equal(result.ok,false);
  assert.match(result.errors.join(' '),/JavaScript syntax error/);
});

test('static validation reports invalid JSON', async () => {
  const result = await validateProposals([{path:'package.json',content:'{"scripts":'}]);
  assert.equal(result.ok,false);
  assert.match(result.errors.join(' '),/invalid JSON/);
});

test('static validation rejects duplicate, unsafe and oversized proposals', async () => {
  const result = await validateProposals([
    {path:'src/a.js',content:'export const a = 1;'},
    {path:'src/a.js',content:'export const b = 2;'},
    {path:'../outside.js',content:'export const c = 3;'},
    {path:'src/large.js',content:'x'.repeat(20)}
  ],{maxFiles:7,maxFileChars:10});
  assert.equal(result.ok,false);
  assert.match(result.errors.join(' '),/Duplicate proposed file path/);
  assert.match(result.errors.join(' '),/Invalid or unsafe/);
  assert.match(result.errors.join(' '),/exceeds/);
});
