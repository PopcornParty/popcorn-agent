import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchRepositoryPaths } from '../repository-search.js';

const files = [
  {type:'blob',path:'src/game/player-controller.js',size:1200},
  {type:'blob',path:'src/game/player-camera.js',size:800},
  {type:'blob',path:'src/player-camera.js',size:700},
  {type:'blob',path:'src/ui/settings-panel.js',size:400},
  {type:'blob',path:'tests/player-controller.test.js',size:500},
  {type:'tree',path:'src/game',size:0}
];

test('repository path search matches all meaningful query terms', () => {
  const result = searchRepositoryPaths(files,'player controller');
  assert.deepEqual(result.map(item=>item.path).sort(),['src/game/player-controller.js','tests/player-controller.test.js'].sort());
});

test('repository path search ranks exact path segments first', () => {
  const result = searchRepositoryPaths(files,'player camera');
  assert.equal(result[0].path,'src/player-camera.js');
});

test('repository path search ignores directories and caps results', () => {
  const result = searchRepositoryPaths(files,'player',1);
  assert.equal(result.length,1);
  assert.ok(result[0].path.endsWith('.js'));
});

test('repository path search handles empty and stop-word-only queries', () => {
  assert.deepEqual(searchRepositoryPaths(files,''),[]);
  assert.deepEqual(searchRepositoryPaths(files,'the and for'),[]);
});
