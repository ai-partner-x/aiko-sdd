/**
 * workflow-profile Validator 单元测试。
 */
import { describe, it, expect, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';

import { workflowProfileValidator } from '../../src/aiko/validators/workflow-profile.js';
import type { AikoChangeMetadata } from '../../src/aiko/change-metadata.aiko.js';
import { createTestChange, expectError, expectNoError } from './helpers.js';
import type { TestChange } from './helpers.js';

const cleanups: TestChange[] = [];

afterEach(async () => {
  while (cleanups.length) {
    const c = cleanups.pop();
    if (c) await c.cleanup();
  }
});

const WORKFLOW_CONFIG = `
aiko:
  enabled: true
  project:
    defaultGitPath: saas-trunk
  workflowProfiles:
    new-feature-s:
      tier: s
      packages: [pd, test, dev]
      gates: [validate]
    defect-xs:
      tier: xs
      packages: [dev]
      gates: [validate]
  gitPaths:
    saas-trunk:
      stages: [feature, main]
      merges:
        feature→main: [validate]
`;

async function writeWorkflowConfig(projectRoot: string): Promise<void> {
  const dir = path.join(projectRoot, 'openspec');
  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.writeFile(path.join(dir, 'config.yaml'), WORKFLOW_CONFIG.trim(), 'utf-8');
}

function makeMeta(overrides: Partial<AikoChangeMetadata> = {}): AikoChangeMetadata {
  return {
    schema: 'spec-driven',
    'change-type': 's',
    scale: 'small',
    workflowProfile: 'new-feature-s',
    ...overrides,
  } as AikoChangeMetadata;
}

describe('workflowProfileValidator', () => {
  it('exposes stable id', () => {
    expect(workflowProfileValidator.id).toBe('workflow-profile');
  });

  it('disabled when workflowProfiles not configured', async () => {
    const tc = await createTestChange({ schema: 'spec-driven', changeType: 's' });
    cleanups.push(tc);
    expect(
      workflowProfileValidator.enabled?.({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      })
    ).toBe(false);
  });

  it('errors when workflowProfile missing', async () => {
    const tc = await createTestChange({
      schema: 'spec-driven',
      changeType: 's',
      changeName: 'wf-missing',
    });
    cleanups.push(tc);
    await writeWorkflowConfig(tc.projectRoot);

    const issues = workflowProfileValidator.run({
      changeDir: tc.changeDir,
      projectRoot: tc.projectRoot,
      metadata: makeMeta({ workflowProfile: undefined }),
    });
    expectError(issues, 'workflowProfile');
  });

  it('passes for valid dev profile with default gitPath', async () => {
    const tc = await createTestChange({
      schema: 'spec-driven',
      changeType: 's',
      changeName: 'wf-dev-ok',
    });
    cleanups.push(tc);
    await writeWorkflowConfig(tc.projectRoot);

    const issues = workflowProfileValidator.run({
      changeDir: tc.changeDir,
      projectRoot: tc.projectRoot,
      metadata: makeMeta({ workflowProfile: 'new-feature-s' }),
    });
    expectNoError(issues);
  });

  it('errors when role not in profile packages', async () => {
    const tc = await createTestChange({
      schema: 'arch-driven',
      changeType: 's',
      changeName: 'wf-arch-bad',
    });
    cleanups.push(tc);
    await writeWorkflowConfig(tc.projectRoot);

    const issues = workflowProfileValidator.run({
      changeDir: tc.changeDir,
      projectRoot: tc.projectRoot,
      metadata: makeMeta({
        schema: 'arch-driven',
        workflowProfile: 'new-feature-s',
      }),
    });
    expectError(issues, 'arch');
  });

  it('errors on group workflowProfile mismatch', async () => {
    const tc = await createTestChange({
      schema: 'spec-driven',
      changeType: 's',
      changeName: 'wf-group-a',
      extraMeta: 'group: demo-group\nworkflowProfile: new-feature-s',
    });
    cleanups.push(tc);
    await writeWorkflowConfig(tc.projectRoot);

    const siblingDir = path.join(tc.projectRoot, 'openspec', 'changes', 'wf-group-b');
    await fs.promises.mkdir(siblingDir, { recursive: true });
    await fs.promises.writeFile(
      path.join(siblingDir, '.openspec.yaml'),
      `schema: spec-driven
change-type: s
group: demo-group
workflowProfile: defect-xs
`,
      'utf-8'
    );

    const issues = workflowProfileValidator.run({
      changeDir: tc.changeDir,
      projectRoot: tc.projectRoot,
      metadata: makeMeta({ group: 'demo-group', workflowProfile: 'new-feature-s' }),
    });
    expectError(issues, '不一致');
  });
});
