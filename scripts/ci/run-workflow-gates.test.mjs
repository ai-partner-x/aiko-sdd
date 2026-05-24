import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { planWorkflowCiTargets } from './run-workflow-gates.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('planWorkflowCiTargets: change group → dev merge-gate', () => {
  const plan = planWorkflowCiTargets(
    ['openspec/changes/store-admin-pd/requirements.mdx'],
    ROOT
  );
  assert.equal(plan.merges.length, 1);
  assert.equal(plan.merges[0].change, 'store-admin');
  assert.equal(plan.merges[0].group, 'store-admin');
});

test('planWorkflowCiTargets: examples demo only → ci-e2e', () => {
  const plan = planWorkflowCiTargets(
    ['examples/payment-demo/src/foo.ts'],
    ROOT
  );
  assert.equal(plan.merges.length, 0);
  assert.equal(plan.demos.length, 1);
  assert.equal(plan.demos[0].demo, 'payment-demo');
  assert.deepEqual(plan.demos[0].gates, ['validate', 'ci-e2e']);
});

test('planWorkflowCiTargets: dev merge dedupes demo', () => {
  const plan = planWorkflowCiTargets(
    [
      'openspec/changes/store-admin/tasks.md',
      'examples/store-admin-demo/page.tsx',
    ],
    ROOT
  );
  assert.equal(plan.merges.length, 1);
  assert.equal(plan.demos.length, 0);
});
