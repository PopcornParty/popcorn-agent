import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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
  ],{maxFiles:20,maxFileChars:10});
  assert.equal(result.ok,false);
  assert.match(result.errors.join(' '),/Duplicate proposed file path/);
  assert.match(result.errors.join(' '),/Invalid or unsafe/);
  assert.match(result.errors.join(' '),/exceeds/);
});

test('Windows desktop package includes runtime validator and disables auto-publishing', async () => {
  const packageJson = JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
  assert.ok(packageJson.build.files.includes('proposal-validation.js'));
  assert.match(packageJson.scripts.dist,/--publish never/);
});

test('static validation supports larger coherent project changes within bounded limits', async () => {
  const files = Array.from({length:20},(_,index)=>({
    path:'src/level/part-' + index + '.js',
    content:'export const part' + index + ' = ' + index + ';'
  }));
  const result = await validateProposals(files,{maxFiles:20,maxFileChars:20000,maxTotalChars:400000});
  assert.equal(result.ok,true);
  assert.equal(result.checked,20);
  const tooMany = await validateProposals([...files,{path:'src/extra.js',content:'export {};'}],{maxFiles:20,maxFileChars:20000,maxTotalChars:400000});
  assert.equal(tooMany.ok,false);
  assert.match(tooMany.errors.join(' '),/maximum is 20/);
});

test('static validation enforces a combined project size limit', async () => {
  const result = await validateProposals([
    {path:'src/a.js',content:'a'.repeat(250)},
    {path:'src/b.js',content:'b'.repeat(250)}
  ],{maxFiles:20,maxFileChars:300,maxTotalChars:400});
  assert.equal(result.ok,false);
  assert.match(result.errors.join(' '),/Combined proposed file contents exceed/);
});


test('static validation rejects Windows case-insensitive path collisions', async () => {
  const result = await validateProposals([
    {path:'src/Game.js',content:'export const a = 1;'},
    {path:'src/game.js',content:'export const b = 2;'}
  ]);
  assert.equal(result.ok,false);
  assert.match(result.errors.join(' '),/Case-insensitive path collision/);
});

test('static validation rejects Windows reserved names and trailing dots', async () => {
  const result = await validateProposals([
    {path:'src/CON.txt',content:'reserved'},
    {path:'src/trailing./file.js',content:'export {};'}
  ]);
  assert.equal(result.ok,false);
  assert.match(result.errors.join(' '),/Windows-incompatible path segment/);
});

test('static validation rejects a path used as both a file and directory', async () => {
  const result = await validateProposals([
    {path:'src/engine',content:'file'},
    {path:'src/engine/physics.js',content:'export {};'}
  ]);
  assert.equal(result.ok,false);
  assert.match(result.errors.join(' '),/File\/directory path conflict/);
});


test('static validation rejects case collisions in parent directories', async () => {
  const result = await validateProposals([
    {path:'Assets/player.png',content:'image-a'},
    {path:'assets/enemy.png',content:'image-b'}
  ]);
  assert.equal(result.ok,false);
  assert.match(result.errors.join(' '),/Case-insensitive path collision/);
});
