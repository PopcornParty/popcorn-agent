import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_TOOL_ROUNDS } from '../agent-limits.js';

test('agent has enough bounded tool rounds for multi-file inspection and implementation', () => {
  assert.equal(MAX_TOOL_ROUNDS,10);
  assert.ok(Number.isInteger(MAX_TOOL_ROUNDS));
  assert.ok(MAX_TOOL_ROUNDS >= 10 && MAX_TOOL_ROUNDS <= 12);
});
