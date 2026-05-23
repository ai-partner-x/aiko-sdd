/**
 * feature-bundle unit tests.
 */

import { describe, it, expect, afterEach } from 'vitest';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';

import { createTestChange, expectError, expectNoError } from './helpers.js';
import { applyAikoChangeDirRules } from '../../src/aiko/index.js';
import {
  buildInitialBundleFields,
  getExpectedReferences,
  referencesEqual,
  resolveBundle,
  slugForRole,
  slugsForGroup,
} from '../../src/aiko/feature-bundle.js';
import { bundleReferencesValidator } from '../../src/aiko/validators/bundle-references.js';

describe('feature-bundle', () => {
  it('slugForRole follows naming convention', () => {
    expect(slugForRole('purchase-order', 'pd')).toBe('purchase-order-pd');
    expect(slugForRole('purchase-order', 'dev')).toBe('purchase-order');
    expect(slugsForGroup('foo')).toEqual({
      pd: 'foo-pd',
      arch: 'foo-arch',
      dev: 'foo',
      test: 'foo-test',
    });
  });

  it('getExpectedReferences for m/l profile', () => {
    const devRefs = getExpectedReferences('dev', 'purchase-order', 'm');
    expect(devRefs).toEqual([
      { type: 'pd', change: 'purchase-order-pd' },
      { type: 'arch', change: 'purchase-order-arch' },
      { type: 'test', change: 'purchase-order-test' },
    ]);

    const archRefs = getExpectedReferences('arch', 'purchase-order', 'l');
    expect(archRefs).toEqual([{ type: 'pd', change: 'purchase-order-pd' }]);
  });

  it('buildInitialBundleFields returns group + references', () => {
    const fields = buildInitialBundleFields('test', 'my-feature', 'm');
    expect(fields.group).toBe('my-feature');
    expect(fields.references).toEqual([{ type: 'pd', change: 'my-feature-pd' }]);
  });

  it('referencesEqual ignores order', () => {
    const a = [{ type: 'pd' as const, change: 'x-pd' }];
    const b = [{ type: 'pd' as const, change: 'x-pd' }];
    expect(referencesEqual(a, b)).toBe(true);
    expect(referencesEqual([{ type: 'pd', change: 'a' }], [{ type: 'pd', change: 'b' }])).toBe(false);
  });
});

describe('feature-bundle resolve + validator', () => {
  let cleanup: (() => Promise<void>) | null = null;

  afterEach(async () => {
    if (cleanup) {
      await cleanup();
      cleanup = null;
    }
  });

  it('resolveBundle finds siblings by group field', async () => {
    const pd = await createTestChange({
      changeName: 'demo-pd',
      schema: 'pd-driven',
      changeType: 'm',
      extraMeta: 'group: demo',
    });
    const devDir = path.join(pd.projectRoot, 'openspec', 'changes', 'demo');
    await fs.mkdir(devDir, { recursive: true });
    await fs.writeFile(
      path.join(devDir, '.openspec.yaml'),
      'schema: spec-driven\nchange-type: m\nscale: medium\ngroup: demo\n',
      'utf-8'
    );
    cleanup = () => pd.cleanup();

    const bundle = await resolveBundle(pd.projectRoot, 'demo');
    expect(bundle.groupId).toBe('demo');
    expect(bundle.profile).toBe('m');
    expect(bundle.members.pd?.name).toBe('demo-pd');
    expect(bundle.members.dev?.name).toBe('demo');
  });

  it('bundle-references validator errors on mismatch', async () => {
    const tc = await createTestChange({
      changeName: 'feat',
      schema: 'spec-driven',
      changeType: 'm',
      extraMeta: `group: feat\nreferences:\n  - type: arch\n    change: feat-arch`,
    });
    cleanup = () => tc.cleanup();

    const issues = applyAikoChangeDirRules(tc.changeDir, tc.projectRoot);
    expectError(issues, 'references 与 group');
  });

  it('bundle-references validator passes when references match template', async () => {
    const pd = await createTestChange({
      changeName: 'ok-pd',
      schema: 'pd-driven',
      changeType: 'm',
      extraMeta: 'group: ok',
    });
    const devDir = path.join(pd.projectRoot, 'openspec', 'changes', 'ok');
    await fs.mkdir(devDir, { recursive: true });
    await fs.writeFile(
      path.join(devDir, '.openspec.yaml'),
      [
        'schema: spec-driven',
        'change-type: m',
        'scale: medium',
        'group: ok',
        'references:',
        '  - type: pd',
        '    change: ok-pd',
        '  - type: arch',
        '    change: ok-arch',
        '  - type: test',
        '    change: ok-test',
      ].join('\n') + '\n',
      'utf-8'
    );
    cleanup = () => pd.cleanup();

    const issues = bundleReferencesValidator.run({
      changeDir: devDir,
      projectRoot: pd.projectRoot,
      metadata: {
        schema: 'spec-driven',
        'change-type': 'm',
        scale: 'medium',
        group: 'ok',
        references: [
          { type: 'pd', change: 'ok-pd' },
          { type: 'arch', change: 'ok-arch' },
          { type: 'test', change: 'ok-test' },
        ],
      },
    });
    expectNoError(issues);
  });
});
