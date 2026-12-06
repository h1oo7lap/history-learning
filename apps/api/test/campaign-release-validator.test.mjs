import assert from 'node:assert/strict';
import test from 'node:test';
import { validateDraftRelease } from '../src/campaign/campaign-release-validator.ts';
const make = (id, order, prerequisites = []) => ({
  id, identityId: `identity-${id}`, displayOrder: order, prerequisites,
  activities: [{ id: `activity-${id}`, type: 'LESSON', required: true, revisionId: `revision-${id}` }],
});
const codes = (nodes) => validateDraftRelease(nodes).map((issue) => issue.code);
test('accepts valid linear release', () => assert.deepEqual(codes([make('a', 0), make('b', 1, ['a'])]), []));
test('accepts branching acyclic release', () => assert.deepEqual(codes([make('a', 0), make('b', 1, ['a']), make('c', 2, ['a'])]), []));
test('rejects missing and self prerequisite', () => {
  assert.ok(codes([make('a', 0, ['missing'])]).includes('UNKNOWN_PREREQUISITE'));
  assert.ok(codes([make('a', 0, ['a'])]).includes('SELF_DEPENDENCY'));
});
test('detects cycle with multiple nodes', () => {
  const issues = validateDraftRelease([make('a', 0, ['b']), make('b', 1, ['c']), make('c', 2, ['a'])]);
  assert.deepEqual(new Set(issues.filter((i) => i.code === 'DEPENDENCY_CYCLE').map((i) => i.nodeId)), new Set(['a','b','c']));
});
test('rejects duplicate identities, order and node ids', () => {
  const issues = codes([make('a', 0), { ...make('b', 0), identityId: 'identity-a' }, make('a', 2)]);
  for (const code of ['DUPLICATE_NODE_ID', 'DUPLICATE_IDENTITY', 'DUPLICATE_ORDER']) assert.ok(issues.includes(code));
});
test('rejects nodes with no required activity or missing revision', () => {
  const node = make('a', 0);
  node.activities[0].required = false;
  node.activities[0].revisionId = ' ';
  assert.ok(codes([node]).includes('NO_REQUIRED_ACTIVITY'));
  assert.ok(codes([node]).includes('MISSING_REVISION'));
});
test('rejects duplicate activity IDs', () => {
  const node = make('a', 0);
  node.activities.push({ ...node.activities[0] });
  assert.ok(codes([node]).includes('DUPLICATE_ACTIVITY'));
});
