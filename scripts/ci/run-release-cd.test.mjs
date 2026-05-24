import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  listReadyArchiveGroups,
  planReleaseCd,
  resolveMergeEdgeToMain,
} from './run-release-cd.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('resolveMergeEdgeToMain: saas-trunk → feature→main', () => {
  const edge = resolveMergeEdgeToMain(
    {
      'saas-trunk': {
        merges: { 'feature→main': ['validate', 'archive-group'] },
      },
    },
    'saas-trunk'
  );
  assert.equal(edge.name, 'feature→main');
  assert.deepEqual(edge.gates, ['validate', 'archive-group']);
});

test('planReleaseCd: uses config cd.gates', () => {
  const plan = planReleaseCd(ROOT);
  assert.ok(plan.globalGates.includes('release'));
  assert.ok(plan.globalGates.includes('integration'));
  assert.deepEqual(plan.groupGates, ['archive-group']);
});

test('listReadyArchiveGroups: returns array', () => {
  const groups = listReadyArchiveGroups(ROOT);
  assert.ok(Array.isArray(groups));
});
